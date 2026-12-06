import type { Edge } from '@xyflow/react'
import { describe, expect, it } from 'vitest'
import { findBoardIC } from '@/lib/boardNets'
import { validatePinConnection } from '@/lib/pinValidator'
import { simulateBoard } from '@/lib/simulationEngine'
import { synthesizeCircuitFromSOP } from '@/lib/kmap/circuitSynthesizer'
import { useKMapStore } from '@/stores/useKMapStore'
import { useEditorEdgesStore } from '@/stores/useEditorEdgesStore'
import type { ICSlot } from '@/stores/useBoardStore'

const inputPanel = 'main-input-clock-panel'
const outputPanel = 'main-output-panel'
const chip = 'ic-chip-1'

function wire(source: string, sourceHandle: string, target: string, targetHandle: string): Edge {
  return { id: `${source}/${sourceHandle}/${target}/${targetHandle}`, source, sourceHandle, target, targetHandle }
}

function placeChip(partNumber: string, slotId = 'slot-1'): ICSlot {
  const definition = findBoardIC(partNumber)!
  return { slotId, isSelected: false, icDefinition: { ...definition, partNumber } }
}

const power = [wire(outputPanel, 'pin-VCC', chip, 'pin-14'), wire(inputPanel, 'input-gnd', chip, 'pin-7')]

describe('board signals', () => {
  it.each(['74LS10', '74LS20', '74LS30'])('evaluates %s NAND groups', (part) => {
    const definition = findBoardIC(part)!
    const inputs = definition.pins.filter((pin) => pin.function === 'input')
    const outputs = definition.pins.filter((pin) => pin.function === 'output')
    const edges = [...power, ...inputs.map((pin, index) => wire(inputPanel, `input-${index}`, chip, `pin-${pin.number}`))]
    const allHigh = Object.fromEntries(inputs.map((_, index) => [index, true]))
    for (const [switches, expected] of [[allHigh, 'LOW'], [{}, 'HIGH']] as const) {
      const result = simulateBoard(edges, [placeChip(part)], switches, true)
      expect(outputs.map((pin) => result.pinSignals[chip]?.[`pin-${pin.number}`])).toEqual(outputs.map(() => expected))
    }
  })

  it('rejects a second driver and resolves legacy conflicting nets as unknown in either order', () => {
    const low = wire(inputPanel, 'input-0', chip, 'pin-1')
    const high = wire(inputPanel, 'input-1', chip, 'pin-1')
    const slots = [placeChip('74LS04')]
    expect(validatePinConnection({ source: high.source, target: high.target, sourceHandle: high.sourceHandle!, targetHandle: high.targetHandle! }, slots, [low]).valid).toBe(false)
    for (const order of [[low, high], [high, low]]) {
      const result = simulateBoard([...power, ...order], slots, { 1: true }, true)
      expect(result.pinSignals[chip]?.['pin-1']).toBe('X')
      expect(result.updatedEdges.slice(2).map((edge) => edge.data?.signalState)).toEqual(['X', 'X'])
    }
  })

  it('uses LOW for untouched switches on a powered board', () => {
    const edges = [...power, wire(inputPanel, 'input-0', chip, 'pin-1')]
    const result = simulateBoard(edges, [placeChip('74LS04')], {}, true)
    expect(result.pinSignals[chip]?.['pin-1']).toBe('LOW')
    expect(result.pinSignals[chip]?.['pin-2']).toBe('HIGH')
  })
})

describe('K-map to board', () => {
  it('loads adjacent literals and constants and preserves the table on an invalid expression', () => {
    const store = useKMapStore.getState()
    store.resetProject()
    store.setVariables(3)
    expect(store.loadFromSOP("A'B + BC'")).toBeNull()
    expect(useKMapStore.getState().minterms).toEqual([2, 3, 6])
    expect(store.loadFromSOP('A + UNKNOWN')).toMatch(/Unknown variable/)
    expect(useKMapStore.getState().minterms).toEqual([2, 3, 6])
    expect(store.loadFromSOP('1')).toBeNull()
    expect(useKMapStore.getState().minterms).toHaveLength(8)
  })

  it.each([
    { expression: 'AB', variables: ['A', 'B'], minterms: [3] },
    { expression: "A'B + BC'", variables: ['A', 'B', 'C'], minterms: [2, 3, 6] },
    { expression: 'ABCDE', variables: ['A', 'B', 'C', 'D', 'E'], minterms: [31] },
    { expression: 'AB · C', variables: ['AB', 'C'], minterms: [3] },
    { expression: '1', variables: ['A', 'B'], minterms: [0, 1, 2, 3] },
    { expression: '0', variables: ['A', 'B'], minterms: [] },
  ])('synthesizes $expression for every input combination', ({ expression, variables, minterms }) => {
    const synthesis = synthesizeCircuitFromSOP(expression, variables)
    expect(synthesis.success).toBe(true)
    const slots = synthesis.slots.map(({ slotId, partNumber }) => placeChip(partNumber, slotId))
    for (let minterm = 0; minterm < 2 ** variables.length; minterm++) {
      const switches = Object.fromEntries(variables.map((_, i) => [i, Boolean(minterm & (1 << (variables.length - 1 - i)))]))
      const output = simulateBoard(synthesis.edges, slots, switches, true).outputSignals['0']
      expect(output, `minterm ${minterm}`).toBe(minterms.includes(minterm) ? 1 : 0)
    }
  })
})

it('undoes the wire even after hover and signal updates', () => {
  const editor = useEditorEdgesStore.getState()
  editor.setEdges([])
  const history = useEditorEdgesStore.temporal.getState()
  history.clear()
  const edge = wire(inputPanel, 'input-0', chip, 'pin-1')
  editor.setEdges([edge])
  editor.setHoveredEdgeId(edge.id)
  editor.setEdgeSignals({ [edge.id]: 'HIGH' })
  expect(useEditorEdgesStore.temporal.getState().pastStates).toHaveLength(1)
  history.undo()
  expect(useEditorEdgesStore.getState().edges).toEqual([])
})
