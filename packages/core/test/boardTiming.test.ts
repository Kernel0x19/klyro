import { describe, expect, it } from 'vitest'
import { findBoardIC, stepBoardSimulation, type BoardSimulationState } from '../src'

const source = 'main-input-clock-panel'
const output = 'main-output-panel'
const chip = 'ic-chip-1'

function circuit(part: string, links: [string, number][], pins: number[], ripple = false) {
  const definition = findBoardIC(part)!
  const endpoints = [
    ...links.map(([handle, pin]) => [handle === 'VCC' ? output : source, handle === 'VCC' ? 'pin-VCC' : handle, chip, `pin-${pin}`]),
    [output, 'pin-VCC', chip, `pin-${definition.vcc}`], [source, 'input-gnd', chip, `pin-${definition.gnd}`],
    ...pins.map((pin, index) => [chip, `pin-${pin}`, output, `pin-${index}`]),
    ...(ripple ? [[chip, 'pin-12', chip, 'pin-1']] : []),
  ]
  return {
    slots: [{ icDefinition: { partNumber: part } }],
    wires: endpoints.map(([source, sourceHandle, target, targetHandle], id) =>
      ({ id: String(id), source: source!, sourceHandle: sourceHandle!, target: target!, targetHandle: targetHandle! })),
  }
}

describe('Board timing', () => {
  it('samples D only on a rising edge and clears asynchronously', () => {
    const board = circuit('74LS74', [['input-0', 2], ['clock-1', 3], ['input-1', 1], ['VCC', 4]], [5])
    let previous: BoardSimulationState | undefined
    const trace = [
      [false, false, true, 0],
      [false, true, true, 0],
      [true, true, true, 1],
      [true, false, true, 1],
      [false, false, true, 1],
      [true, false, true, 0],
      [true, true, false, 0],
    ] as const
    const changes: number[] = []
    for (const [time, [clock, d, clear, expected]] of trace.entries()) {
      const result = stepBoardSimulation({ ...board, previous, time, clocks: { 1: clock }, switches: { 0: d, 1: clear } })
      previous = result.state
      expect(result.state.pins[output]?.['pin-0']).toBe(expected)
      if (result.transitions.some((event) => event.node === output && event.pin === 'pin-0')) changes.push(time)
    }
    expect(changes).toEqual([0, 2, 5])
  })

  it('toggles JK on falling edges and propagates ripple clock events exactly once', () => {
    const jk = circuit('74LS76', [['clock-1', 1], ['VCC', 2], ['VCC', 3], ['VCC', 4], ['VCC', 16]], [15])
    const counter = circuit('74LS93', [['clock-1', 14], ['input-gnd', 2], ['input-gnd', 3]], [12, 9, 8, 11], true)
    for (const [board, expected] of [[jk, [0, 0, 1, 1, 0, 0, 1]], [counter, [0, 0, 1, 1, 2, 2, 3]]] as const) {
      let previous: BoardSimulationState | undefined
      const result = expected.map((_, index) => {
        previous = stepBoardSimulation({ ...board, previous, clocks: { 1: index % 2 === 1 } }).state
        return [0, 1, 2, 3].reduce((value, pin) => value + (previous?.pins[output]?.[`pin-${pin}`] === 1 ? 1 << pin : 0), 0)
      })
      expect(result).toEqual(expected)
    }
  })

  it('preserves unknown and floating signals as distinct transition values', () => {
    const wires = [
      { id: 'a', source, sourceHandle: 'input-0', target: output, targetHandle: 'pin-0' },
      { id: 'b', source, sourceHandle: 'input-1', target: output, targetHandle: 'pin-0' },
      { id: 'c', source: output, sourceHandle: 'pin-1', target: output, targetHandle: 'pin-2' },
    ]
    const result = stepBoardSimulation({ slots: [], wires, switches: { 1: true } })
    expect(result.state.pins[output]).toMatchObject({ 'pin-0': 'X', 'pin-1': 'Z', 'pin-2': 'Z' })
    expect(result.diagnostics).toHaveLength(1)
  })
})

it('shifts one serial bit through each of the four output pins', () => {
  const board = circuit('74LS194', [['VCC', 1], ['input-0', 2], ['VCC', 9], ['input-gnd', 10], ['clock-1', 11]], [15, 14, 13, 12])
  let previous: BoardSimulationState | undefined
  const levels = [false, true, false, true, false, true, false, true]
  const expected = [0, 1, 1, 2, 2, 4, 4, 8]
  for (const [index, level] of levels.entries()) {
    previous = stepBoardSimulation({ ...board, previous, switches: { 0: index === 1 }, clocks: { 1: level } }).state
    const word = [0, 1, 2, 3].reduce((value, bit) => value + (previous?.pins[output]?.[`pin-${bit}`] === 1 ? 1 << bit : 0), 0)
    expect(word).toBe(expected[index])
  }
})
