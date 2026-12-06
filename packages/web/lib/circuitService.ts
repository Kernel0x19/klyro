import { createClient } from './supabase/client'
import type { SavedBoardState, SavedProjectState } from './boardStateSerializer'
import {
  createProjectId,
  writeProjectDraft,
  type ProjectChanges,
  type NullableSections,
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

export async function saveProjectChanges(projectId: string, changes: ProjectChanges):
Promise<{ error: string | null; conflict?: Partial<NullableSections> }> {
  const { data, error } = await createClient().rpc('klyro_save_project_sections', {
    target_project_id: projectId, changes,
  })
  if (error?.code === 'PGRST202') {
    return { error: 'Cloud save is unavailable. Apply the project-save migration in Supabase, then try again.' }
  }
  if (error) return { error: error.message }
  if (data?.status === 'saved') return { error: null }
  if (data?.status === 'conflict') {
    const conflict = data.sections as Partial<NullableSections>
    const modules = Object.keys(conflict).map((section) => section === 'kmap' ? 'K-Map' : section.toUpperCase())
    return { error: `Another session changed ${modules.join(', ')}. Your draft is still available.`, conflict }
  }
  return { error: 'This project no longer exists or could not be opened.' }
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
