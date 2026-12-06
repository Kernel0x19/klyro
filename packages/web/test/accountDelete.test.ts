import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { POST } from '@/app/api/account/delete/route'

const mock = vi.hoisted(() => ({ getAdmin: vi.fn(), rpc: vi.fn(), signOut: vi.fn(), remove: vi.fn(), list: vi.fn(), email: vi.fn() }))
vi.mock('next/server', () => ({ NextResponse: { json: Response.json } }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: mock.getAdmin }))
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: () => ({
    auth: {
      getUser: async () => ({ data: { user: { id: 'account', email: 'account@example.invalid' } }, error: null }),
      signOut: mock.signOut,
    },
  }),
}))

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubEnv('RESEND_API_KEY', 'test')
  vi.stubGlobal('fetch', mock.email)
  mock.email.mockResolvedValue({ ok: true })
  mock.rpc.mockResolvedValue({ data: true, error: null })
  mock.list.mockResolvedValue({ data: [{ name: 'avatar.png' }], error: null })
  mock.remove.mockResolvedValue({ error: null })
  mock.getAdmin.mockReturnValue({
    rpc: mock.rpc,
    storage: {
      listBuckets: async () => ({ data: [{ name: 'avatars' }], error: null }),
      from: () => ({ list: mock.list, remove: mock.remove }),
    },
  })
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('stops at preflight when the deletion transaction is unavailable', async () => {
  mock.rpc.mockResolvedValueOnce({ data: null, error: { message: 'migration missing' } })
  const response = await POST()
  expect(response.status).toBe(503)
  expect(mock.rpc).toHaveBeenCalledOnce()
  expect(mock.remove).not.toHaveBeenCalled()
  expect(mock.email).not.toHaveBeenCalled()
})

it('sends no confirmation if auth deletion fails', async () => {
  mock.rpc.mockResolvedValueOnce({ data: true }).mockResolvedValueOnce({ error: { message: 'transaction rolled back' } })
  const response = await POST()
  expect(response.status).toBe(500)
  expect(mock.signOut).not.toHaveBeenCalled()
  expect(mock.email).not.toHaveBeenCalled()
})

it('removes avatar files before the database transaction and confirms only after success', async () => {
  expect((await POST()).status).toBe(200)
  expect(mock.remove).toHaveBeenCalledWith(['account/avatar.png'])
  expect(mock.rpc).toHaveBeenNthCalledWith(2, 'klyro_delete_account', { target_user_id: 'account' })
  expect(mock.remove.mock.invocationCallOrder[0]).toBeLessThan(mock.rpc.mock.invocationCallOrder[1]!)
  expect(mock.email.mock.invocationCallOrder[0]).toBeGreaterThan(mock.rpc.mock.invocationCallOrder[1]!)
})

it('allows retry after Storage cleanup fails without deleting database rows first', async () => {
  mock.remove.mockResolvedValueOnce({ error: { message: 'temporary Storage failure' } })
  expect((await POST()).status).toBe(500)
  expect(mock.rpc).toHaveBeenCalledOnce()
  expect(mock.email).not.toHaveBeenCalled()
  expect((await POST()).status).toBe(200)
  expect(mock.email).toHaveBeenCalledOnce()
})
