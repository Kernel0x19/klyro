import type { SavedBoardState, SavedProjectState } from './boardStateSerializer'
import type { SavedFSMState } from './fsm/types'
import type { SavedKMapState } from './kmap/types'

export interface ProjectSections {
  board: SavedBoardState
  kmap: SavedKMapState
  fsm: SavedFSMState
}

type NullableSections = { [Section in keyof ProjectSections]: ProjectSections[Section] | null }
export type ProjectChanges = {
  [Section in keyof ProjectSections]?: { base: NullableSections[Section]; value: ProjectSections[Section] }
}

export const PROJECT_SECTIONS = ['board', 'kmap', 'fsm'] as const
const temporaryDrafts = new Map<string, ProjectChanges>()

export function getProjectSections(project: SavedProjectState | null): NullableSections {
  if (!project) return { board: null, kmap: null, fsm: null }
  const { version, icSlots, edges, inputStates, isPowerOn, kmap, fsm } = project
  const board = Array.isArray(icSlots) && Array.isArray(edges)
    ? { version: version ?? '0.1.0', icSlots, edges, inputStates: inputStates ?? {}, isPowerOn: isPowerOn ?? true }
    : null
  return { board, kmap: kmap ?? null, fsm: fsm ?? null }
}

export function combineProjectSections(sections: NullableSections): SavedProjectState {
  return {
    ...sections.board,
    ...(sections.kmap ? { kmap: sections.kmap } : {}),
    ...(sections.fsm ? { fsm: sections.fsm } : {}),
  }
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
  }
}

export function checkProjectConflicts(sections: NullableSections, changes: ProjectChanges) {
  return PROJECT_SECTIONS.filter((name) => {
    const change = changes[name]
    if (!change) return false
    const latest = projectFingerprint(sections[name])
    return latest !== projectFingerprint(change.base) && latest !== projectFingerprint(change.value)
  })
}

export function projectDraftKey(projectId: string, userId?: string) {
  return `klyro-draft-v1:${userId ?? 'guest'}:${projectId}`
}

export function readProjectDraft(projectId: string, userId?: string): ProjectChanges {
  const key = projectDraftKey(projectId, userId)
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

export function writeProjectDraft(projectId: string, userId: string | undefined, changes: ProjectChanges) {
  const key = projectDraftKey(projectId, userId)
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
