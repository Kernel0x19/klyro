import { describe, expect, it } from 'vitest'
import { generateASMChart } from '@/lib/fsm/asmGenerator'
import { evaluateCondition, generateInputCombinations, generateStateTable, MAX_FSM_INPUTS } from '@/lib/fsm/stateTableGenerator'
import { exportStateTableToCSV, exportStateTableToLaTeX, exportStateTableToMarkdown } from '@/lib/fsm/fsmExporter'
import type { FSMState, FSMTransition } from '@/lib/fsm/types'
import { useFSMStore } from '@/stores/useFSMStore'

const states: FSMState[] = ['s0', 's1', 's2', 's3'].map((id) => ({
  id, name: id === 's0' ? 'State "A"' : id, x: 0, y: 0, isInitial: id === 's0', mooreOutputs: {},
}))
const transitions: FSMTransition[] = [
  { id: 't1', fromState: 's0', toState: 's1', condition: 'X=0, Y=0', mealyOutputs: {} },
  { id: 't2', fromState: 's0', toState: 's2', condition: 'X=0 & Y=1', mealyOutputs: {} },
  { id: 't3', fromState: 's0', toState: 's3', condition: 'X=1', mealyOutputs: {} },
]
const inputs = ['X', 'Y']

describe('FSM transitions', () => {
  it('rejects malformed comparisons and references to unknown inputs', () => {
    expect(evaluateCondition('X=typo', { X: 0 })).toBe(false)
    expect(evaluateCondition('!Y', { X: 1 })).toBe(false)
    expect(evaluateCondition('X && !Y', { X: 1, Y: 0 })).toBe(true)
    expect(evaluateCondition('m=1', { M: 1 })).toBe(true)
  })

  it('represents every ordered branch in the state table and the ASM chart', () => {
    const { rows, encodings } = generateStateTable(states, transitions, inputs, [], 'moore', 'binary')
    expect(rows.filter((row) => row.presentStateId === 's0').map((row) => row.nextStateId)).toEqual(['s1', 's2', 's3', 's3'])
    const chart = generateASMChart(states, transitions, inputs, [], 'moore', encodings)
    expect(chart.edges.filter((edge) => edge.label === '1').map((edge) => edge.target)).toEqual(['asm-state-s1', 'asm-state-s2', 'asm-state-s3'])
    expect(chart.edges).toContainEqual(expect.objectContaining({ source: 'asm-dec-t1', target: 'asm-dec-t2', label: '0' }))
  })

  it('restores FSM structure and bounds input expansion', () => {
    const store = useFSMStore.getState()
    store.loadSnapshot({ states, transitions, inputs, outputs: [], machineType: 'moore', encoding: 'gray', viewMode: 'asm', inputValues: { X: 1, Y: 0 } })
    store.stepClock()
    expect(useFSMStore.getState().activeStateId).toBe('s3')
    expect(generateInputCombinations(Array.from({ length: 32 }, (_, index) => `I${index}`))).toEqual([])
    store.loadSnapshot({ states: [], transitions: [], inputs: Array.from({ length: MAX_FSM_INPUTS }, (_, index) => `I${index}`), outputs: [], machineType: 'moore', encoding: 'binary', viewMode: 'diagram', inputValues: {} })
    expect(store.addInput('EXTRA')).toMatch(/up to/)
  })

  it('escapes literal quotes in CSV names', () => {
    const { rows } = generateStateTable(states, transitions, inputs, [], 'moore', 'binary')
    expect(exportStateTableToCSV(rows, inputs, [])).toContain('"State ""A""",')
  })

  it('escapes user labels as text in Markdown and LaTeX tables', () => {
    const namedStates = states.map((state, index) => index === 0 ? { ...state, name: 'A | B_2 & <IDLE>\nNext' } : state)
    const { rows } = generateStateTable(namedStates, transitions, inputs, ['Z_0'], 'moore', 'binary')
    expect(exportStateTableToMarkdown(rows, inputs, ['Z_0'])).toContain('A \\| B\\_2 &amp; &lt;IDLE&gt;<br>Next')
    const latex = exportStateTableToLaTeX(rows, inputs, ['Z_0'])
    expect(latex).toContain('A | B\\_2 \\& <IDLE> Next')
    expect(latex).toContain('Out (Z\\_0)')
  })

  it('deletes selected graph elements and chooses a new initial state when necessary', () => {
    const store = useFSMStore.getState()
    store.loadSnapshot({ states, transitions, inputs, outputs: [], machineType: 'moore', encoding: 'binary', viewMode: 'diagram', inputValues: {} })
    const rows = useFSMStore.getState().tableRows
    store.moveState('s1', { x: 10, y: 20 })
    expect(useFSMStore.getState().tableRows).toBe(rows)
    store.removeElements(['s0'], ['t3'])
    expect(useFSMStore.getState().transitions).toEqual([])
    expect(useFSMStore.getState().states.find((state) => state.isInitial)?.id).toBe('s1')
    expect(useFSMStore.getState().activeStateId).toBe('s1')
  })
})
