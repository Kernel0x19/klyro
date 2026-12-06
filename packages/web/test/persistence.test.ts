import { beforeEach, describe, expect, it, vi } from 'vitest'
import { serializeBoardState } from '@/lib/boardStateSerializer'
import { createProjectWithBoardState, loadProjectState, saveProjectChanges } from '@/lib/circuitService'
import { findProjectDrafts, readProjectDraft, writeProjectDraft } from '@/lib/projectState'

const mock = vi.hoisted(() => ({ from: vi.fn(), abortSignal: vi.fn(), rpc: vi.fn() }))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => mock }))

const original = serializeBoardState([], [], { 0: true }, true)
const edited = serializeBoardState([], [], { 0: false }, true)

beforeEach(() => {
  mock.from.mockReturnValue({
    select() {
      return {
        eq() { return this },
        abortSignal(signal: AbortSignal) { mock.abortSignal(signal); return this },
        maybeSingle: async () => ({ data: { board_state: original }, error: null }),
      }
    },
  })
  const storage: Record<string, string> = {}
  Object.defineProperties(storage, {
    getItem: { value: (key: string) => storage[key] ?? null },
    setItem: { value: (key: string, value: string) => { storage[key] = value } },
    removeItem: { value: (key: string) => { delete storage[key] } },
  })
  vi.stubGlobal('localStorage', storage)
})

describe('project saves', () => {
  it('passes cancellation through to a project read', async () => {
    const controller = new AbortController()
    expect(await loadProjectState('p', 'user', controller.signal)).toEqual({ data: original, error: null })
    expect(mock.abortSignal).toHaveBeenCalledWith(controller.signal)
  })

  it('sends dirty sections and returns the server conflict baseline', async () => {
    mock.rpc.mockResolvedValueOnce({ data: { status: 'conflict', sections: { board: original } }, error: null })
    const changes = { board: { base: null, value: edited } }
    expect(await saveProjectChanges('p', changes)).toMatchObject({ conflict: { board: original } })
    expect(mock.rpc).toHaveBeenCalledWith('klyro_save_project_sections', { target_project_id: 'p', changes })
  })

  it('reports a missing row or a database error without claiming success', async () => {
    mock.rpc.mockResolvedValueOnce({ data: { status: 'missing' }, error: null })
    mock.rpc.mockResolvedValueOnce({ data: null, error: { message: 'Database unavailable' } })
    expect(await saveProjectChanges('p', {})).toMatchObject({ error: expect.stringContaining('no longer exists') })
    expect(await saveProjectChanges('p', {})).toEqual({ error: 'Database unavailable' })
  })

  it('reports a missing project save migration distinctly from a conflict', async () => {
    mock.rpc.mockResolvedValueOnce({ data: null, error: { code: 'PGRST202', message: 'Could not find the function' } })
    expect(await saveProjectChanges('p', {})).toEqual({
      error: 'Cloud save is unavailable. Apply the project-save migration in Supabase, then try again.',
    })
  })

  it('stores independent drafts for tabs and owners', () => {
    const first = { board: { base: null, value: original } }
    const second = { board: { base: null, value: edited } }
    writeProjectDraft('p', 'user', first, 'tab1')
    writeProjectDraft('p', 'user', second, 'tab2')
    expect(readProjectDraft('p', 'user', 'tab1')).toEqual(first)
    expect(findProjectDrafts('p', 'user', 'tab1')).toEqual([{ id: 'tab2', changes: second }])
    expect(findProjectDrafts('p', 'other', 'tab1')).toEqual([])
    writeProjectDraft('p', 'user', {}, 'tab1')
    expect(readProjectDraft('p', 'user', 'tab2')).toEqual(second)
  })

  it('stores a new guest lab as an isolated project draft', async () => {
    const result = await createProjectWithBoardState(undefined, 'Example', edited)
    expect(result.error).toBeNull()
    expect(readProjectDraft(result.projectId).board?.value).toEqual(edited)
    expect(readProjectDraft(result.projectId, 'user')).toEqual({})
  })
})
