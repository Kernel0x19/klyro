import {
  stepBoardSimulation, toBoardSignal, type ChipState, type LogicValue, type PinSignals,
} from '@klyro/core'
import type { Edge } from '@xyflow/react'
import type { ICSlot } from '@/stores/useBoardStore'

export type { ChipState, PinSignals, SignalState } from '@klyro/core'

const logic: Record<string, LogicValue> = { HIGH: 1, LOW: 0, X: 'X', unconnected: 'Z' }

export function simulateBoard(
  edges: Edge[],
  slots: ICSlot[],
  switches: Record<string, boolean>,
  powered: boolean,
  clocks: Record<string, boolean> = {},
  chips: Record<string, ChipState> = {},
  previousPins: PinSignals = {},
  tick = 0,
) {
  const previous = {
    chips, time: Math.max(0, tick - 1),
    pins: Object.fromEntries(Object.entries(previousPins).map(([node, values]) => [
      node, Object.fromEntries(Object.entries(values).map(([pin, value]) => [pin, logic[value] ?? 'Z'])),
    ])),
  }
  const { state, wireSignals, transitions, diagnostics } = stepBoardSimulation({ wires: edges, slots, switches, powered, clocks, previous, time: tick })
  const pinSignals = Object.fromEntries(Object.entries(state.pins).map(([node, values]) => [
    node, Object.fromEntries(Object.entries(values).map(([pin, value]) => [pin, toBoardSignal(value)])),
  ]))
  const outputSignals = Object.fromEntries(Object.entries(state.pins['main-output-panel'] ?? {})
    .filter(([pin]) => pin !== 'pin-VCC').map(([pin, value]) => [pin.replace('pin-', ''), value]))
  return {
    updatedEdges: edges.map((edge) => ({ ...edge, data: { ...edge.data, signalState: toBoardSignal(wireSignals[edge.id] ?? 'Z') } })),
    updatedChipStates: state.chips,
    pinSignals,
    outputSignals,
    transitions,
    diagnostics,
  }
}
