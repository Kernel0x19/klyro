import { beforeEach, describe, expect, it, vi } from 'vitest'
import { serializeBoardState, type SavedProjectState } from '@/lib/boardStateSerializer'
import { createProjectWithBoardState, loadProjectState, saveProjectChanges } from '@/lib/circuitService'
import { readProjectDraft, writeProjectDraft } from '@/lib/projectState'
import type { SavedKMapState } from '@/lib/kmap/types'

const mock = vi.hoisted(() => ({ from: vi.fn(), abortSignal: vi.fn() }))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => mock }))

const originalBoard = serializeBoardState([], [], { 0: true }, true)
const nextBoard = serializeBoardState([], [], { 0: false }, false)
const map: SavedKMapState = { version: '1.0', variables: 2, variableNames: ['A', 'B'], cellValues: [1, 0, 0, 0] }
const changedMap: SavedKMapState = { ...map, cellValues: [1, 0, 1, 0] }

let row: { board_state: SavedProjectState; last_edited: string } | null
let readError: string | null
let beforeUpdate: (() => void) | undefined
let updateCount: number

beforeEach(() => {
  row = { board_state: { ...originalBoard, kmap: map }, last_edited: '2026-12-05T12:00:00.000Z' }
  readError = null
  beforeUpdate = undefined
  updateCount = 0
  mock.from.mockReturnValue({
    select() {
      return {
        eq() { return this },
        abortSignal(signal: AbortSignal) { mock.abortSignal(signal); return this },
        maybeSingle: async () => ({ data: readError ? null : row, error: readError ? { message: readError } : null }),
      }
    },
    update(update: NonNullable<typeof row>) {
      let expected: string
      return {
        eq(column: string, value: string) {
          if (column === 'last_edited') expected = value
          return this
        },
        select() { return this },
        async maybeSingle() {
          updateCount++
          beforeUpdate?.()
          beforeUpdate = undefined
          if (row?.last_edited !== expected) return { data: null, error: null }
          row = update
          return { data: { project_id: 'p' }, error: null }
        },
      }
    },
  })
  const storage = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  })
})

describe('project saves', () => {
  it('passes the editor cancellation signal through to the project read', async () => {
    const controller = new AbortController()
    expect(await loadProjectState('p', 'user', controller.signal)).toEqual({ data: row?.board_state, error: null })
    expect(mock.abortSignal).toHaveBeenCalledWith(controller.signal)
  })

  it('preserves the K-map on a board save and the board on a K-map save', async () => {
    expect(await saveProjectChanges('p', 'user', { board: { base: originalBoard, value: nextBoard } })).toEqual({ error: null })
    expect(row?.board_state).toEqual({ ...nextBoard, kmap: map })
    expect(await saveProjectChanges('p', 'user', { kmap: { base: map, value: changedMap } })).toEqual({ error: null })
    expect(row?.board_state).toEqual({ ...nextBoard, kmap: changedMap })
  })

  it('retries unrelated concurrent writes and preserves both module changes', async () => {
    beforeUpdate = () => {
      row = { board_state: { ...originalBoard, kmap: changedMap }, last_edited: '2026-12-05T12:00:00.001Z' }
    }
    expect(await saveProjectChanges('p', 'user', { board: { base: originalBoard, value: nextBoard } })).toEqual({ error: null })
    expect(updateCount).toBe(2)
    expect(row?.board_state).toEqual({ ...nextBoard, kmap: changedMap })
  })

  it('does not report success after a deletion race', async () => {
    beforeUpdate = () => { row = null }
    expect(await saveProjectChanges('p', 'user', { board: { base: originalBoard, value: nextBoard } })).toMatchObject({ error: expect.stringContaining('no longer exists') })
    expect(row).toBeNull()
  })

  it('detects concurrent writes to the same module and skips writes after a read error', async () => {
    const differentBoard = serializeBoardState([], [], { 1: true }, false)
    beforeUpdate = () => {
      row = { board_state: { ...differentBoard, kmap: map }, last_edited: '2026-12-05T12:00:00.001Z' }
    }
    expect(await saveProjectChanges('p', 'user', { board: { base: originalBoard, value: nextBoard } })).toMatchObject({ conflict: true })
    expect(updateCount).toBe(1)
    readError = 'Database unavailable'
    expect(await saveProjectChanges('p', 'user', { kmap: { base: map, value: changedMap } })).toEqual({ error: readError })
    expect(updateCount).toBe(1)
    expect(row?.board_state).toEqual({ ...differentBoard, kmap: map })
  })

  it('stores a guest synthesis under its new project ID and isolates drafts by owner', async () => {
    const old = { board: { base: null, value: originalBoard } }
    writeProjectDraft('old', undefined, old)
    const result = await createProjectWithBoardState(undefined, 'Synthesized', nextBoard)
    expect(result.error).toBeNull()
    expect(readProjectDraft(result.projectId).board?.value).toEqual(nextBoard)
    expect(readProjectDraft('old')).toEqual(old)
    expect(readProjectDraft(result.projectId, 'user')).toEqual({})
  })
})
