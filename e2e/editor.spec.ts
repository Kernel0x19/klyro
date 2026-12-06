import { randomUUID } from 'node:crypto'
import { expect, request, test, type BrowserContext, type Page } from '@playwright/test'

const backend = 'http://127.0.0.1:54321'
const origin = 'http://127.0.0.1:3107'
const anon = process.env.KLYRO_E2E_ANON ?? ''
const service = process.env.KLYRO_E2E_ADMIN ?? ''
const headers = (key: string, token = key) => ({ apikey: key, Authorization: `Bearer ${token}` })
const path = (id: string, module: string) => `/editor/${id}?module=${module}`
const save = (page: Page) => page.getByTitle('Save project (Ctrl+S)').click()

async function setSop(page: Page, value: string) {
  const input = page.getByLabel('Load SOP')
  await input.fill(value)
  await input.press('Enter')
}

async function createUser(context: BrowserContext) {
  const server = await request.newContext({ baseURL: backend, extraHTTPHeaders: headers(service) })
  const email = `${randomUUID()}@klyro.test`
  const password = randomUUID()
  const created = await server.post('/auth/v1/admin/users', { data: { email, password, email_confirm: true } })
  expect(created.ok()).toBe(true)
  const user = await created.json()
  const response = await server.post('/auth/v1/token?grant_type=password', { headers: headers(anon), data: { email, password } })
  expect(response.ok()).toBe(true)
  const session = await response.json()
  await context.addCookies([{
    url: origin, name: 'sb-127-auth-token', value: 'base64-' + Buffer.from(JSON.stringify({
      ...session, expires_at: Math.floor(Date.now() / 1000) + session.expires_in,
    })).toString('base64url'),
  }])
  const client = await request.newContext({ baseURL: backend, extraHTTPHeaders: headers(anon, session.access_token) })
  return { user, client, server }
}

async function createProject(client: Awaited<ReturnType<typeof request.newContext>>, userId: string) {
  const id = randomUUID()
  const result = await client.post('/rest/v1/circuits', { data: { project_id: id, user_id: userId, name: 'Editor fixture' } })
  expect(result.ok()).toBe(true)
  return id
}

async function saveModule(page: Page) {
  const pending = page.waitForResponse((response) => response.url().includes('/rpc/klyro_save_project_sections') && response.ok())
  await save(page)
  return (await pending).json()
}

test('guest PLD evaluates presets and reloads independently of the K-Map', async ({ page }) => {
  const id = randomUUID()
  await page.goto(path(id, 'pld'))
  await page.getByRole('button', { name: 'Full adder' }).click()
  await expect(page.getByText('7 / 8 enabled')).toBeVisible()
  const lastRow = page.getByRole('table').last().getByRole('row').last()
  await expect(lastRow.locator('td')).toHaveText(['1', '1', '1', '1', '1'])
  await page.screenshot({ path: test.info().outputPath('pld-full-adder.png') })
  await page.getByRole('button', { name: 'K-Map Visualiser' }).click()
  await setSop(page, 'AB')
  await page.getByRole('button', { name: 'PLD', exact: true }).click()
  await page.waitForURL('**?module=pld')
  await page.reload()
  await expect(page.getByText('7 / 8 enabled')).toBeVisible()
  await page.getByRole('button', { name: 'K-Map Visualiser' }).click()
  await expect(page.getByText('AB', { exact: true }).first()).toBeVisible()
})

test('PLD schematic shows fixed PAL routes and shared PLA routes without changing drafts', async ({ page }) => {
  const id = randomUUID()
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.addInitScript(() => localStorage.setItem('klyro-theme', 'light'))
  await page.goto(path(id, 'pld'))
  const matrix = page.getByRole('button', { name: 'Matrix', exact: true })
  const schematic = page.getByRole('button', { name: 'Schematic', exact: true })
  await expect(matrix).toHaveAttribute('aria-pressed', 'true')
  const draft = () => page.evaluate((project) => {
    const session = sessionStorage.getItem('klyro-editor-session')
    return localStorage.getItem(`klyro-draft-v1:guest:${project}:${session}`)
  }, id)

  const empty = await draft()
  await schematic.click()
  const pal = page.getByRole('img', { name: 'PAL circuit schematic' })
  await expect(pal.locator('[data-or-output][data-fixed="true"]')).toHaveCount(8)
  await expect(pal.locator('[data-enabled="false"]')).toHaveCount(8)
  await expect(pal).toHaveAccessibleDescription(/F = 0\. G = 0/)
  expect(await draft()).toBe(empty)

  const shared = page.getByRole('button', { name: 'Shared-term example' })
  await shared.click()
  await expect(pal.locator('[data-enabled="true"] [data-or-output]')).toHaveCount(4)
  await expect(pal.locator('[data-product-term="1"] [data-or-output="F"]')).toHaveCount(1)
  await expect(pal.locator('[data-product-term="5"] [data-or-output="G"]')).toHaveCount(1)

  page.once('dialog', (dialog) => dialog.accept())
  await page.getByLabel('Device').selectOption('pla')
  await shared.click()
  const pla = page.getByRole('img', { name: 'PLA circuit schematic' })
  await expect(pla.locator('[data-enabled="true"]')).toHaveCount(3)
  await expect(pla.locator('[data-product-term="1"] [data-or-output]')).toHaveCount(2)
  await expect(pla.locator('[data-or-output][data-fixed="true"]')).toHaveCount(0)
  await expect(pla.locator('[data-and-input]')).toHaveCount(4)
  await expect(page.getByRole('heading', { name: 'Equations' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Truth table', exact: true })).toBeVisible()

  const programmed = await draft()
  await matrix.click()
  await expect(page.getByRole('checkbox', { name: 'P1 to G', exact: true })).toBeChecked()
  await schematic.click()
  expect(await draft()).toBe(programmed)
  await page.screenshot({ path: test.info().outputPath('pla-schematic-light.png') })
  await page.reload()
  await expect(matrix).toHaveAttribute('aria-pressed', 'true')
  await schematic.click()
  await expect(pla.locator('[data-product-term="1"] [data-or-output]')).toHaveCount(2)
})

test('PLD schematic tracks full-adder edits and stays readable in dark and narrow views', async ({ page }) => {
  const id = randomUUID()
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.addInitScript(() => {
    localStorage.setItem('klyro-theme', 'dark')
    sessionStorage.setItem('klyro_mobile_dismissed', 'true')
  })
  await page.goto(path(id, 'pld'))
  await page.getByRole('button', { name: 'Full adder' }).click()
  await page.getByRole('button', { name: 'Schematic', exact: true }).click()
  const pal = page.getByRole('img', { name: 'PAL circuit schematic' })
  await expect(pal.locator('[data-and-input][data-inverted="true"]')).toHaveCount(6)
  await expect(pal.locator('[data-product-term="8"]')).toHaveAttribute('data-enabled', 'false')
  await expect(page.getByRole('table').getByRole('row').nth(4).locator('td')).toHaveText(['0', '1', '1', '0', '1'])
  await page.screenshot({ path: test.info().outputPath('pal-schematic-dark.png') })

  await page.getByRole('button', { name: 'Matrix', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Enable P8', exact: true }).check()
  await page.getByRole('button', { name: 'Schematic', exact: true }).click()
  await expect(pal.locator('[data-product-term="8"][data-enabled="true"] [data-product-label]')).toHaveText('1')
  await expect(page.getByRole('table').getByRole('row').nth(1).locator('td')).toHaveText(['0', '0', '0', '0', '1'])

  await page.setViewportSize({ width: 390, height: 844 })
  const region = page.getByRole('region', { name: 'Scrollable logic schematic' })
  await expect.poll(() => region.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true)
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test('PLD schematic updates only after applying a K-Map import', async ({ page }) => {
  const id = randomUUID()
  await page.goto(path(id, 'k-map-visualiser'))
  await setSop(page, "A'B")
  await page.getByRole('button', { name: 'PLD', exact: true }).click()
  await page.getByRole('button', { name: 'Schematic', exact: true }).click()
  const pal = page.getByRole('img', { name: 'PAL circuit schematic' })
  await page.getByRole('button', { name: 'Preview K-Map import' }).click()
  await expect(pal.locator('[data-enabled="true"]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Apply import' }).click()
  await expect(pal.locator('[data-product-term="1"][data-enabled="true"] [data-product-label]')).toHaveText('A′·B')
  await expect(pal.locator('[data-and-input="A"][data-inverted="true"]')).toHaveCount(1)
})

test('ASM keeps return paths visible and centers itself in split view', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  const id = randomUUID()
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.addInitScript((projectId) => {
    if (sessionStorage.getItem('fsm-fixture')) return
    sessionStorage.setItem('fsm-fixture', '1')
    const states = Array.from({ length: 4 }, (_, i) => ({
      id: `s${i}`, name: `S${i}`, x: 100 + i * 130, y: 140, isInitial: i === 0, mooreOutputs: {},
    }))
    const transitions = [1, 0, 1, 0].map((target, i) => ({
      id: `t${i}`, fromState: `s${i}`, toState: `s${target}`, condition: '1', mealyOutputs: {},
    }))
    localStorage.setItem(`klyro-draft-v1:guest:${projectId}`, JSON.stringify({ fsm: { base: null, value: {
      states, transitions, inputs: ['X'], outputs: ['Z'], machineType: 'mealy', encoding: 'binary',
      inputValues: { X: 0 }, viewMode: 'diagram',
    } } }))
  }, id)
  await page.goto(path(id, 'fsm'))
  await page.getByRole('button', { name: 'Symmetrical Layout' }).click()
  await page.getByRole('button', { name: 'ASM Chart', exact: true }).click()
  const chart = page.locator('#fsm-asm-canvas')
  await expect(chart.locator('.react-flow__edge-path')).toHaveCount(4)
  await page.getByRole('button', { name: 'Split', exact: true }).click()
  await expect(chart.locator('.react-flow__edge-path')).toHaveCount(4)
  await expect.poll(async () => {
    const pane = await chart.boundingBox()
    const node = await chart.locator('.react-flow__node').first().boundingBox()
    return Boolean(pane && node && node.x > pane.x && node.x + node.width < pane.x + pane.width && node.width > 110)
  }).toBe(true)
  await page.screenshot({ path: test.info().outputPath('fsm-split.png') })
  expect(errors).toEqual([])
})

test('FSM applies the theme to both canvases and the state table in the same frame', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('klyro-theme')) localStorage.setItem('klyro-theme', 'light')
  })
  await page.goto(path(randomUUID(), 'fsm'))
  await page.getByLabel('Preset', { exact: true }).selectOption({ label: "Sequence Detector '101' (Mealy)" })
  await page.getByRole('button', { name: 'Split', exact: true }).click()
  await page.locator('#fsm-asm-canvas .react-flow__node-asmState').first().waitFor()
  await page.getByRole('button', { name: 'Editor settings' }).click()

  async function verifyTheme(buttonName: string, theme: string, surface: string, label: string) {
    const frames = await page.getByRole('button', { name: buttonName, exact: true }).evaluate(async (button) => {
      const selectors = [
        '.fsm-state-node', '.fsm-state-table', '#fsm-asm-canvas .react-flow__node-asmState > div', '.fsm-transition-label',
      ]
      const sample = () => ({
        theme: document.documentElement.dataset.theme,
        backgrounds: selectors.map((selector) => getComputedStyle(document.querySelector(selector)!).backgroundColor),
      })
      const toggle = button as HTMLButtonElement
      toggle.click()
      const immediate = sample()
      const firstFrame = await new Promise<ReturnType<typeof sample>>((resolve) => requestAnimationFrame(() => resolve(sample())))
      return [immediate, firstFrame]
    })
    const expected = { theme, backgrounds: [surface, surface, surface, label] }
    expect(frames).toEqual([expected, expected])
  }

  await verifyTheme('Dark', 'dark', 'rgb(26, 26, 26)', 'rgb(20, 30, 56)')
  await verifyTheme('Light', 'light', 'rgb(245, 246, 250)', 'rgb(238, 242, 255)')
  await verifyTheme('Dark', 'dark', 'rgb(26, 26, 26)', 'rgb(20, 30, 56)')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('light split view shows one readable X decision per state in an up/down FSM', async ({ page }) => {
  const id = randomUUID()
  await page.setViewportSize({ width: 1920, height: 954 })
  await page.addInitScript((projectId) => {
    localStorage.setItem('klyro-theme', 'light')
    const states = Array.from({ length: 4 }, (_, index) => ({
      id: `s${index}`, name: `S${index}`, isInitial: index === 0, mooreOutputs: {},
      x: [332, 492, 332, 172][index], y: [52, 212, 372, 212][index],
    }))
    const transitions = states.flatMap((state, index) => [index % 2, 1 - index % 2].map((value) => ({
      id: `${state.id}-${value}`, fromState: state.id, toState: `s${(index + (value ? 1 : 3)) % 4}`,
      condition: `X=${value}`, mealyOutputs: {},
    })))
    localStorage.setItem(`klyro-draft-v1:guest:${projectId}`, JSON.stringify({ fsm: { base: null, value: {
      states, transitions, inputs: ['X'], outputs: ['Z'], machineType: 'mealy', encoding: 'binary',
      inputValues: { X: 0 }, viewMode: 'split',
    } } }))
  }, id)
  await page.goto(path(id, 'fsm'))
  const chart = page.locator('#fsm-asm-canvas')
  const decisions = chart.locator('.react-flow__node-asmDecision')
  await expect(decisions).toHaveText(['X', 'X', 'X', 'X'])
  await expect(chart.locator('.react-flow__edge-path')).toHaveCount(12)
  await expect.poll(async () => {
    const pane = await chart.boundingBox()
    const last = await decisions.last().boundingBox()
    return Boolean(pane && last && last.width >= 99 && last.y + last.height <= pane.y + pane.height)
  }).toBe(true)
  await page.screenshot({ path: test.info().outputPath('asm-light-split.png') })
})

test('imports an FSM into registered PLD, pulses it, and places it on Board', async ({ page }) => {
  const id = randomUUID()
  await page.goto(path(id, 'fsm'))
  await page.getByLabel('Preset', { exact: true }).selectOption({ label: "Sequence Detector '101' (Mealy)" })
  await page.getByRole('button', { name: 'PLD', exact: true }).click()
  await page.getByRole('button', { name: 'Preview FSM import' }).click()
  await expect(page.getByText(/FSM program fits/)).toBeVisible()
  await page.getByRole('button', { name: 'Apply import' }).click()
  await page.getByRole('button', { name: 'X=0', exact: true }).click()
  await page.getByRole('button', { name: 'Pulse clock', exact: true }).click()
  const clock = page.getByRole('button', { name: 'Pulse clock', exact: true })
  const trace = page.getByRole('list', { name: 'Clock trace' })
  await expect(trace).toBeVisible()
  await page.getByRole('button', { name: 'X=1', exact: true }).click()
  await clock.click()
  await page.getByRole('button', { name: 'X=0', exact: true }).click()
  await clock.click()
  await expect(trace.getByRole('listitem').last()).toHaveText(/1 → [01]{2}1/)
  await page.getByRole('button', { name: 'Place on Board' }).click()
  await page.waitForURL(`**/editor/${id}`)
  await expect.poll(() => page.evaluate((project) => {
    const session = sessionStorage.getItem('klyro-editor-session')
    const board = JSON.parse(localStorage.getItem(`klyro-draft-v1:guest:${project}:${session}`) ?? '{}').board
    return board?.value.icSlots[0]?.icDefinition?.pldProgram?.device
  }, id)).toBe('registered')
})

test('opens a prewired sequential lab and records a real counter pulse', async ({ page }) => {
  await page.goto(`/editor/${randomUUID()}`)
  await page.getByText('Sequential labs', { exact: true }).click()
  await page.getByLabel('Sequential lab').selectOption('counter')
  await page.getByRole('button', { name: 'Open in new project' }).click()
  await page.waitForURL('**?lab=counter')
  await expect(page.getByText(/OUT-3 through OUT-0 count/)).toBeVisible()
  await expect(page.getByTitle('Pin 0: 0', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Pulse clock', exact: true }).click()
  await expect(page.getByTitle('Pin 0: 1', { exact: true })).toBeVisible()
})

test.describe('local Supabase integration', () => {
  test.skip(process.env.KLYRO_TEST_SUPABASE !== '1', 'Requires the local Supabase stack.')

  test('saves and reloads sections, merges different modules and detects same-module conflicts', async ({ page, context }) => {
    const { user, client, server } = await createUser(context)
    const id = await createProject(client, user.id)
    try {
      const staleWrite = await client.patch(`/rest/v1/circuits?project_id=eq.${id}`, { data: { board_state: {} } })
      expect(staleWrite.status()).toBe(403)
      const rename = await client.patch(`/rest/v1/circuits?project_id=eq.${id}`, { data: { name: 'Renamed fixture' } })
      expect(rename.ok()).toBe(true)
      const second = await context.newPage()
      await page.goto(path(id, 'k-map-visualiser'))
      await second.goto(path(id, 'fsm'))
      await page.getByLabel('Load SOP').waitFor()
      await second.getByRole('button', { name: 'Add State' }).waitFor()
      await setSop(page, 'AB')
      await second.getByRole('button', { name: 'Add State' }).click()
      const results = await Promise.all([saveModule(page), saveModule(second)])
      expect(results).toEqual([{ status: 'saved' }, { status: 'saved' }])

      await second.reload()
      await expect(second.locator('.react-flow__node')).toHaveCount(1)
      await second.getByRole('button', { name: 'K-Map Visualiser' }).click()
      await expect(second.getByText('AB', { exact: true }).first()).toBeVisible()
      await setSop(page, 'A')
      expect(await saveModule(page)).toEqual({ status: 'saved' })
      await setSop(second, 'B')
      expect(await saveModule(second)).toMatchObject({ status: 'conflict' })
      await expect(second.getByText(/Another session changed K-Map/)).toBeVisible()
      await second.reload()
      await expect(second.getByText('B', { exact: true }).first()).toBeVisible()
      const row = await client.get(`/rest/v1/circuits?project_id=eq.${id}&select=board_state`)
      expect((await row.json())[0].board_state.kmap.cellValues.filter((bit: number) => bit === 1)).toHaveLength(8)
      expect((await (await client.post('/rest/v1/rpc/klyro_save_project_sections', { data: { target_project_id: randomUUID(), changes: {} } })).json()).status).toBe('missing')
    } finally {
      await server.delete(`/auth/v1/admin/users/${user.id}`)
      await client.dispose()
      await server.dispose()
    }
  })

  test('keeps an offline draft until reconnecting and then syncs it', async ({ page, context }) => {
    const { user, client, server } = await createUser(context)
    const id = await createProject(client, user.id)
    let offline = false
    try {
      await page.route('**/rest/v1/circuits?*', async (route) => {
        if (offline && new URL(route.request().url()).searchParams.get('select')?.includes('board_state')) {
          await route.fulfill({ status: 400, json: { message: 'Fixture project storage unavailable' } })
        } else await route.continue()
      })
      await page.goto(path(id, 'k-map-visualiser'))
      await setSop(page, 'AB')
      offline = true
      await page.reload()
      await page.getByRole('button', { name: 'Open local draft', exact: true }).click()
      await expect(page.getByText('Working from a local draft.', { exact: false })).toBeVisible()
      await expect(page.getByText('AB', { exact: true }).first()).toBeVisible()
      await setSop(page, 'A')
      await save(page)
      await expect(page.getByText('Draft saved in this browser')).toBeVisible()
      offline = false
      await page.getByRole('button', { name: 'Reconnect' }).click()
      await page.getByLabel('Load SOP').waitFor()
      expect(await saveModule(page)).toMatchObject({ status: 'saved' })
      await page.reload()
      await expect(page.getByText('A', { exact: true }).first()).toBeVisible()
    } finally {
      await server.delete(`/auth/v1/admin/users/${user.id}`)
      await client.dispose()
      await server.dispose()
    }
  })

  test('deletes owned Storage objects, project rows, and the account through the app', async ({ page, context }) => {
    const { user, client, server } = await createUser(context)
    const id = await createProject(client, user.id)
    const object = `/storage/v1/object/avatars/${user.id}/test.png`
    try {
      const uploaded = await client.post(object, { data: Buffer.from([137, 80, 78, 71]), headers: { 'Content-Type': 'image/png' } })
      expect(uploaded.ok()).toBe(true)
      await page.goto(path(id, 'board'))
      const deletion = await page.request.post('/api/account/delete')
      expect(deletion.ok()).toBe(true)
      const remaining = await server.get(`/rest/v1/circuits?project_id=eq.${id}`)
      expect(await remaining.json()).toEqual([])
      expect((await server.get(`/auth/v1/admin/users/${user.id}`)).status()).toBe(404)
      expect((await server.get(object)).ok()).toBe(false)
    } finally {
      await server.delete(object)
      await server.delete(`/auth/v1/admin/users/${user.id}`)
      await client.dispose()
      await server.dispose()
    }
  })
})
