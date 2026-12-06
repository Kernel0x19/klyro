import type { PldProgram } from '@klyro/core'
import type { SavedBoardState, SavedProjectState } from './boardStateSerializer'
import type { SavedFSMState } from './fsm/types'
import type { SavedKMapState } from './kmap/types'

export interface ProjectSections {
  board: SavedBoardState
  kmap: SavedKMapState
  fsm: SavedFSMState
  pld: PldProgram
}

export type NullableSections = { [Section in keyof ProjectSections]: ProjectSections[Section] | null }
export type ProjectChanges = {
  [Section in keyof ProjectSections]?: { base: NullableSections[Section]; value: ProjectSections[Section] }
}

export const PROJECT_SECTIONS = ['board', 'kmap', 'fsm', 'pld'] as const
const temporaryDrafts = new Map<string, ProjectChanges>()

export function getProjectSections(project: SavedProjectState | null): NullableSections {
  if (!project) return { board: null, kmap: null, fsm: null, pld: null }
  const { version, icSlots, edges, inputStates, isPowerOn, kmap, fsm, pld } = project
  const board = Array.isArray(icSlots) && Array.isArray(edges)
    ? { version: version ?? '0.1.0', icSlots, edges, inputStates: inputStates ?? {}, isPowerOn: isPowerOn ?? true }
    : null
  return { board, kmap: kmap ?? null, fsm: fsm ?? null, pld: pld ?? null }
}

/** JSONB may return object fields in a different order than the local snapshot. */
export function projectFingerprint(value: unknown): string {
  return JSON.stringify(value, (_key, entry) => {
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) return entry
    return Object.fromEntries(Object.entries(entry).sort(([left], [right]) => left.localeCompare(right)))
  })
}

export function applyProjectChanges(sections: NullableSections, changes: ProjectChanges): NullableSections {
  return {
    board: changes.board?.value ?? sections.board,
    kmap: changes.kmap?.value ?? sections.kmap,
    fsm: changes.fsm?.value ?? sections.fsm,
    pld: changes.pld?.value ?? sections.pld,
  }
}

export function projectDraftKey(projectId: string, userId?: string, sessionId?: string) {
  return `klyro-draft-v1:${userId ?? 'guest'}:${projectId}${sessionId ? `:${sessionId}` : ''}`
}

export function readProjectDraft(projectId: string, userId?: string, sessionId?: string): ProjectChanges {
  const key = projectDraftKey(projectId, userId, sessionId)
  const temporary = temporaryDrafts.get(key)
  if (temporary) return temporary
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return {}
    const draft = JSON.parse(raw) as ProjectChanges | null
    if (!draft || typeof draft !== 'object') return {}
    return Object.fromEntries(PROJECT_SECTIONS.flatMap((name) => {
      const section = draft[name]
      return section && typeof section === 'object' && section.value && 'base' in section
        ? [[name, section]] : []
    }))
  } catch {
    return {}
  }
}

export function writeProjectDraft(projectId: string, userId: string | undefined, changes: ProjectChanges, sessionId?: string) {
  const key = projectDraftKey(projectId, userId, sessionId)
  try {
    if (Object.keys(changes).length === 0) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(changes))
    temporaryDrafts.delete(key)
    return true
  } catch {
    temporaryDrafts.set(key, changes)
    return false
  }
}

export function createProjectId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, '0')).join('')
}


let draftSession: string | undefined

export function getDraftSession() {
  if (draftSession) return draftSession
  draftSession = createProjectId()
  try {
    const previous = sessionStorage.getItem('klyro-editor-session')
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    if (previous && navigation?.type === 'reload') draftSession = previous
    sessionStorage.setItem('klyro-editor-session', draftSession)
  } catch {
    // In-memory drafts still work when browser storage is blocked.
  }
  return draftSession
}

export function findProjectDrafts(projectId: string, userId: string | undefined, sessionId: string) {
  const prefix = projectDraftKey(projectId, userId) + ':'
  try {
    return Object.keys(localStorage).filter((key) => key.startsWith(prefix) && key !== prefix + sessionId)
      .map((key) => ({ id: key.slice(prefix.length), changes: readProjectDraft(projectId, userId, key.slice(prefix.length)) }))
      .filter(({ changes }) => Object.keys(changes).length > 0)
  } catch {
    return []
  }
}
