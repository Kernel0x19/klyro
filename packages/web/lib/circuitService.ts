import { createClient } from './supabase/client'
import type { SavedBoardState, SavedProjectState } from './boardStateSerializer'
import {
  applyProjectChanges,
  checkProjectConflicts,
  combineProjectSections,
  createProjectId,
  getProjectSections,
  writeProjectDraft,
  type ProjectChanges,
} from './projectState'

async function loadProjectRow(projectId: string, userId: string, signal?: AbortSignal) {
  const query = createClient().from('circuits').select('board_state, last_edited')
    .eq('project_id', projectId).eq('user_id', userId)
  return (signal ? query.abortSignal(signal) : query).maybeSingle()
}

export async function loadProjectState(projectId: string, userId: string, signal?: AbortSignal) {
  const { data, error } = await loadProjectRow(projectId, userId, signal)
  if (error) return { data: null, error: error.message }
  if (!data) return { data: null, error: 'This project no longer exists or could not be opened.' }
  return { data: data.board_state as SavedProjectState | null, error: null }
}

/** Use the row timestamp as a compare-and-swap token. Retry unrelated concurrent writes. */
export async function saveProjectChanges(projectId: string, userId: string, changes: ProjectChanges):
Promise<{ error: string | null; conflict?: boolean }> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const { data: row, error: readError } = await loadProjectRow(projectId, userId)
    if (readError) return { error: readError.message }
    if (!row) return { error: 'This project no longer exists or could not be opened.' }

    const remote = getProjectSections(row.board_state as SavedProjectState | null)
    const conflicts = checkProjectConflicts(remote, changes)
    if (conflicts.length) {
      return { error: `Another session changed ${conflicts.map((section) => section === 'kmap' ? 'the K-map' : `the ${section}`).join(', ')}. Your draft is still available.`, conflict: true }
    }
    const boardState = combineProjectSections(applyProjectChanges(remote, changes))
    const previousTimestamp = row.last_edited as string
    const nextTimestamp = new Date(Math.max(Date.now(), Date.parse(previousTimestamp) + 1)).toISOString()
    const { data, error } = await createClient().from('circuits')
      .update({ board_state: boardState, last_edited: nextTimestamp })
      .eq('project_id', projectId).eq('user_id', userId).eq('last_edited', previousTimestamp)
      .select('project_id').maybeSingle()
    if (error) return { error: error.message }
    if (data) return { error: null }
  }
  return { error: 'The project changed while saving. Your edits are still available. Try saving again.' }
}

export async function createProjectWithBoardState(
  userId: string | undefined,
  projectName: string,
  boardState: SavedBoardState,
): Promise<{ projectId: string; error: string | null }> {
  const projectId = createProjectId()
  if (!userId) {
    const stored = writeProjectDraft(projectId, undefined, { board: { base: null, value: boardState } })
    return { projectId, error: stored ? null : 'The browser could not store the new project.' }
  }

  const { error } = await createClient().from('circuits').insert({
    user_id: userId,
    name: projectName,
    module: 'board',
    project_id: projectId,
    board_state: boardState,
    last_edited: new Date().toISOString(),
  })
  return { projectId, error: error?.message ?? null }
}
