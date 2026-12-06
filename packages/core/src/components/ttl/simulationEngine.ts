/**
 * Klyro — Digital Logic Simulation Engine
 *
 * Implements an iterative signal propagation and IC evaluation loop:
 * - Multi-pass edge propagation connecting drivers (input panels, VCC, IC outputs) to inputs
 * - IC power verification (strict VCC & GND requirement)
 * - Combinational logic gate and MSI chip evaluation (Adders, Comparators, Decoders, Multiplexers)
 * - Sequential logic flip-flop and counter evaluation with edge-triggered clock detection
 * - Convergence detection up to MAX_PROPAGATION_PASSES
 */

import { getICGateGroups, type GateType } from './icLibrary'
import { boardPinKey, CLOCK_PINS, compileBoardNets, findBoardIC, INPUT_SWITCHES, isBoardDriver } from './boardNets'
import { createPldProgram, stepPld, validatePldProgram, type PldProgram } from '../../pld/program'
import type { LogicValue } from '../../contracts/Signal'
import type { BoardWire } from './boardNets'
import {
  evaluate74LS83,
  evaluate74LS85,
  evaluate74LS138,
  evaluate74LS139,
  evaluate74LS151,
  evaluate74LS153,
  type ICEvaluatorContext,
} from './combinational'
import {
  evaluate74LS74,
  evaluate74LS76,
  type SequentialEvaluatorContext,
} from './sequential'
import {
  evaluate74LS90,
  evaluate74LS93,
  evaluate74x191,
} from './counters'
import type { ChipState, PinSignals, SignalState } from './boardSignals'
import { evaluate74x194 } from './shiftRegisters'

type ICSlot = { icDefinition: { partNumber: string; pldProgram?: PldProgram } | null }
type Wire = BoardWire & { id: string }

/** Maximum relaxation passes allowed for signals to settle across cascading gates */
const MAX_PROPAGATION_PASSES = 64

/**
 * Evaluates an idealized primitive digital logic gate with given input states.
 *
 * @param type Gate function: 'AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR', 'XNOR'
 * @param inputs Array of input signal states
 * @returns Output SignalState ('HIGH', 'LOW', or 'X')
 */
function evaluateGate(type: GateType, inputs: SignalState[]): SignalState {
  if (inputs.some((i) => i === 'X' || i === 'unconnected')) {
    if (inputs.includes('LOW') && (type === 'AND' || type === 'NAND')) return type === 'AND' ? 'LOW' : 'HIGH'
    if (inputs.includes('HIGH') && (type === 'OR' || type === 'NOR')) return type === 'OR' ? 'HIGH' : 'LOW'
    return 'X'
  }
  const bools = inputs.map((i) => i === 'HIGH')
  switch (type) {
    case 'AND':
      return bools.every(Boolean) ? 'HIGH' : 'LOW'
    case 'OR':
      return bools.some(Boolean) ? 'HIGH' : 'LOW'
    case 'NOT':
      return bools[0] ? 'LOW' : 'HIGH'
    case 'NAND':
      return bools.every(Boolean) ? 'LOW' : 'HIGH'
    case 'NOR':
      return bools.some(Boolean) ? 'LOW' : 'HIGH'
    case 'XOR':
      return bools.reduce((a, b) => a !== b, false) ? 'HIGH' : 'LOW'
  }
}

/**
 * Executes a full discrete simulation cycle across the entire digital breadboard.
 *
 * @param edges Active wire edges connecting panels and IC pins
 * @param icSlots Sockets on the breadboard containing IC chips
 * @param inputStates Interactive logic switch inputs (true = HIGH, false = LOW)
 * @param isPowerOn Master power switch state (VCC active)
 * @param clockStates Manual or automatic clock generator pin levels
 * @param chipStates Internal state registers for sequential ICs (flip-flops, counters)
 * @param prevPinSignals Pin states from the previous tick (used for clock edge detection)
 * @returns Updated edge colors, panel output LED states, pin signals, and chip states
 */
function settleBoard(
  edges: readonly Wire[],
  icSlots: readonly ICSlot[],
  inputStates: Record<string, boolean>,
  isPowerOn: boolean,
  clockStates: Record<string, boolean> = {},
  chipStates: Record<string, ChipState> = {},
  prevPinSignals: PinSignals = {}
): {
  wireSignals: Record<string, SignalState>
  diagnostics: string[]
  pinSignals: PinSignals
  updatedChipStates: Record<string, ChipState>
} {
  // If master power is OFF, immediately zero out all wires, outputs, and IC states
  if (!isPowerOn) {
    return {
      wireSignals: Object.fromEntries(edges.map((wire) => [wire.id, 'unconnected'])),
      diagnostics: [],
      pinSignals: {},
      updatedChipStates: {},
    }
  }

  const pinSignals: PinSignals = {}
  const updatedChipStates: Record<string, ChipState> = {}
  for (const [index, slot] of icSlots.entries()) {
    if (!slot.icDefinition) continue
    const nodeId = `ic-chip-${index + 1}`
    const part = slot.icDefinition.partNumber
    const previous = chipStates[nodeId]
    updatedChipStates[nodeId] = previous?.part === part ? { ...previous } : { part }
  }
  const triggeredClockEdges = new Set<string>()

  const setSignal = (nodeId: string, pinId: string, state: SignalState) => {
    (pinSignals[nodeId] ??= {})[pinId] = state
  }

  const getSignal = (nodeId: string, pinId: string): SignalState => {
    return pinSignals[nodeId]?.[pinId] ?? 'unconnected'
  }

  const getPrevSignal = (nodeId: string, pinId: string): SignalState => {
    return prevPinSignals[nodeId]?.[pinId] ?? 'unconnected'
  }

  // 1. Initialize fixed power and user input rails
  setSignal('main-output-panel', 'pin-VCC', 'HIGH')
  setSignal('main-input-clock-panel', 'input-gnd', 'LOW')

  for (const pin of INPUT_SWITCHES) {
    setSignal('main-input-clock-panel', `input-${pin}`, inputStates[pin] ? 'HIGH' : 'LOW')
  }
  for (const pin of CLOCK_PINS) {
    setSignal('main-input-clock-panel', `clock-${pin}`, clockStates[pin] ? 'HIGH' : 'LOW')
  }

  const nets = compileBoardNets(edges).map((pins) => ({
    drivers: pins.filter((pin) => isBoardDriver(pin, icSlots)),
    sinks: pins.filter((pin) => !isBoardDriver(pin, icSlots)),
    pins,
  }))
  const diagnostics = nets.filter((net) => net.drivers.length > 1)
    .map((net) => `Conflicting drivers: ${net.drivers.map(boardPinKey).join(', ')}`)
  const netSignals = new Map<string, SignalState>()
  const propagateEdges = (): boolean => {
    let changed = false
    for (const { drivers, sinks, pins } of nets) {
      const driver = drivers[0]
      const signal = drivers.length > 1 ? 'X' : driver ? getSignal(driver.nodeId, driver.handle) : 'unconnected'
      for (const pin of pins) netSignals.set(boardPinKey(pin), signal)
      for (const { nodeId, handle } of sinks) {
        if (pinSignals[nodeId]?.[handle] !== signal) {
          setSignal(nodeId, handle, signal)
          changed = true
        }
      }
    }
    return changed
  }

  /**
   * Evaluates logic functions for all seated IC chips.
   * Checks VCC/GND connectivity and dispatches to specific chip evaluators.
   */
  const evaluateAllICs = (sampleEdges: boolean): boolean => {
    let changed = false
    for (let i = 0; i < icSlots.length; i++) {
      const slot = icSlots[i]
      if (!slot?.icDefinition) continue
      const nodeId = `ic-chip-${i + 1}`
      const ic = findBoardIC(slot.icDefinition.partNumber)
      if (!ic) continue

      // Strict IC Power Requirement: VCC must be connected to HIGH and GND to LOW
      const vccPin = ic.pins.find((p) => p.function === 'vcc')
      const gndPin = ic.pins.find((p) => p.function === 'gnd')

      const isVccPowered = vccPin
        ? getSignal(nodeId, `pin-${vccPin.number}`) === 'HIGH'
        : true
      const isGndConnected = gndPin
        ? getSignal(nodeId, `pin-${gndPin.number}`) === 'LOW'
        : true

      if (!isVccPowered || !isGndConnected) {
        // If unpowered, force all outputs to unpowered LOW
        for (const pin of ic.pins) {
          if (pin.function === 'output') {
            const prev = getSignal(nodeId, `pin-${pin.number}`)
            if (prev !== 'LOW') {
              setSignal(nodeId, `pin-${pin.number}`, 'LOW')
              changed = true
            }
          }
        }
        if (updatedChipStates[nodeId] && Object.keys(updatedChipStates[nodeId]).length > 0) {
          updatedChipStates[nodeId] = { part: slot.icDefinition.partNumber }
        }
        continue
      }

      // Context interface passed to combinational MSI evaluators
      const ctx: ICEvaluatorContext = {
        getPinSignal: (pinNumber: number) => getSignal(nodeId, `pin-${pinNumber}`),
        setPinSignal: (pinNumber: number, state: SignalState) => {
          const prev = getSignal(nodeId, `pin-${pinNumber}`)
          if (prev !== state) {
            setSignal(nodeId, `pin-${pinNumber}`, state)
            changed = true
          }
        },
      }

      const part = slot.icDefinition.partNumber
      if (part === 'KLYRO-PLD') {
        const program = slot.icDefinition.pldProgram ?? blankPld
        const error = validatePldProgram(program)
        if (error) {
          if (!diagnostics.includes(error)) diagnostics.push(error)
          for (let index = 0; index < 4; index++) ctx.setPinSignal(16 + index, 'X')
          continue
        }
        const chip = updatedChipStates[nodeId] ?? {}
        const registers = program.outputs.map(({ initial }, index): LogicValue => {
          const value = chip[`q${index}`]
          return value === 0 || value === 1 || value === 'X' || value === 'Z' ? value : initial
        })
        const key = `${nodeId}:6`
        const edge = sampleEdges && !triggeredClockEdges.has(key) && getPrevSignal(nodeId, 'pin-6') === 'LOW' && ctx.getPinSignal(6) === 'HIGH'
        if (edge) triggeredClockEdges.add(key)
        const inputs = program.inputs.filter((pin) => pin.feedback === undefined)
          .map((_, index) => toLogicValue(ctx.getPinSignal(index + 1)))
        const result = stepPld(program, inputs, edge ? 1 : 0, ctx.getPinSignal(7) === 'HIGH', { clock: 0, registers })
        updatedChipStates[nodeId] = { part, ...Object.fromEntries(result.state.registers.map((value, index) => [`q${index}`, value])) }
        for (let index = 0; index < 4; index++) ctx.setPinSignal(16 + index, fromLogic[result.outputs[index] ?? 'Z'])
        continue
      }

      // ── Combinational MSI Chips ──────────────────────────────────────────
      if (part === '74LS83') {
        evaluate74LS83(ctx)
        continue
      }
      if (part === '74LS85') {
        evaluate74LS85(ctx)
        continue
      }
      if (part === '74LS138') {
        evaluate74LS138(ctx)
        continue
      }
      if (part === '74LS139') {
        evaluate74LS139(ctx)
        continue
      }
      if (part === '74LS151') {
        evaluate74LS151(ctx)
        continue
      }
      if (part === '74LS153') {
        evaluate74LS153(ctx)
        continue
      }

      // Context interface passed to sequential IC evaluators
      const seqCtx: SequentialEvaluatorContext = {
        getPinSignal: (pinNumber: number) => getSignal(nodeId, `pin-${pinNumber}`),
        getPrevPinSignal: (pinNumber: number) => getPrevSignal(nodeId, `pin-${pinNumber}`),
        setPinSignal: (pinNumber: number, state: SignalState) => {
          const prev = getSignal(nodeId, `pin-${pinNumber}`)
          if (prev !== state) {
            setSignal(nodeId, `pin-${pinNumber}`, state)
            changed = true
          }
        },
        getChipState: () => updatedChipStates[nodeId] ?? {},
        setChipState: (state) => {
          updatedChipStates[nodeId] = state
        },
        isClockTriggered: (pinNumber: number, edge: 'rising' | 'falling') => {
          const key = `${nodeId}:${pinNumber}`
          if (!sampleEdges || triggeredClockEdges.has(key)) return false
          const prev = getPrevSignal(nodeId, `pin-${pinNumber}`)
          const curr = getSignal(nodeId, `pin-${pinNumber}`)
          const hasEdge =
            edge === 'rising'
              ? prev === 'LOW' && curr === 'HIGH'
              : prev === 'HIGH' && curr === 'LOW'
          if (hasEdge) {
            triggeredClockEdges.add(key)
            return true
          }
          return false
        },
      }

      // ── Sequential Flip-Flops & Counters ─────────────────────────────────
      if (part === '74LS74') {
        evaluate74LS74(seqCtx)
        continue
      }
      if (part === '74LS76') {
        evaluate74LS76(seqCtx)
        continue
      }
      if (part === '74LS90') {
        evaluate74LS90(seqCtx)
        continue
      }
      if (part === '74LS93') {
        evaluate74LS93(seqCtx)
        continue
      }
      if (part === '74HC191' || part === '74LS191') {
        evaluate74x191(seqCtx)
        continue
      }
      if (part === '74HC194' || part === '74LS194') {
        evaluate74x194(seqCtx)
        continue
      }

      // ── Standard Multi-Gate SSI Packages (74LS00, 74LS04, 74LS08, etc.) ─
      const gateType = ic.gateType
      if (!gateType) continue
      for (const gate of getICGateGroups(ic)) {
        const inputSignals = gate.inputs.map((pinNum) =>
          getSignal(nodeId, `pin-${pinNum}`)
        )
        const result = evaluateGate(gateType, inputSignals)
        const prevSignal = getSignal(nodeId, `pin-${gate.output}`)
        if (prevSignal !== result) {
          setSignal(nodeId, `pin-${gate.output}`, result)
          changed = true
        }
      }
    }
    return changed
  }

  function settle() {
    for (let pass = 0; pass < MAX_PROPAGATION_PASSES; pass++) {
      const incomingChanged = propagateEdges()
      const outputsChanged = evaluateAllICs(false)
      const outgoingChanged = propagateEdges()
      if (!incomingChanged && !outputsChanged && !outgoingChanged) return
    }
    if (!diagnostics.includes('Signals did not settle')) diagnostics.push('Signals did not settle')
  }

  settle()
  // Clock inputs and data settle before sampling. Propagation between rounds lets a
  // changed output clock a ripple stage without sampling the external edge twice.
  for (let round = 0; round < MAX_PROPAGATION_PASSES; round++) {
    const sampled = triggeredClockEdges.size
    evaluateAllICs(true)
    if (sampled === triggeredClockEdges.size) break
    settle()
  }

  const wireSignals = Object.fromEntries(edges.map((wire) => [
    wire.id, netSignals.get(boardPinKey({ nodeId: wire.source, handle: wire.sourceHandle ?? '' })) ?? 'unconnected',
  ]))
  return { wireSignals, diagnostics, pinSignals, updatedChipStates }
}

const blankPld = createPldProgram()
function toLogicValue(value: SignalState): LogicValue {
  if (value === 'LOW') return 0
  if (value === 'HIGH') return 1
  return value === 'X' ? 'X' : 'Z'
}
const fromLogic: Record<LogicValue, SignalState> = { 0: 'LOW', 1: 'HIGH', X: 'X', Z: 'unconnected' }
export const toBoardSignal = (value: LogicValue): SignalState => fromLogic[value]

type LogicPins = Record<string, Record<string, LogicValue>>

export interface BoardSimulationState {
  time: number
  pins: LogicPins
  chips: Record<string, ChipState>
}

function mapPins<Input, Output>(pins: Record<string, Record<string, Input>>, convert: (value: Input) => Output) {
  return Object.fromEntries(Object.entries(pins).map(([node, signals]) => [
    node, Object.fromEntries(Object.entries(signals).map(([pin, value]) => [pin, convert(value)])),
  ]))
}

export function stepBoardSimulation({
  wires, slots, switches = {}, clocks = {}, powered = true, previous, time = (previous?.time ?? -1) + 1,
}: {
  wires: readonly Wire[]
  slots: readonly ICSlot[]
  switches?: Record<string, boolean>
  clocks?: Record<string, boolean>
  powered?: boolean
  previous?: BoardSimulationState | undefined
  time?: number
}) {
  if (!Number.isFinite(time) || time < (previous?.time ?? 0)) throw new Error('Simulation time cannot run backwards.')
  const result = settleBoard(wires, slots, switches, powered, clocks, previous?.chips, previous ? mapPins(previous.pins, toBoardSignal) : {})
  const pins = mapPins(result.pinSignals, toLogicValue)
  const state: BoardSimulationState = { time, pins, chips: result.updatedChipStates }
  const wireSignals = Object.fromEntries(Object.entries(result.wireSignals).map(([wire, value]) => [wire, toLogicValue(value)]))
  const transitions = Object.entries(pins).flatMap(([node, values]) =>
    Object.entries(values).filter(([pin, value]) => (previous?.pins[node]?.[pin] ?? 'Z') !== value)
      .map(([pin, value]) => ({ node, pin, value, time })),
  )
  for (const [node, values] of Object.entries(previous?.pins ?? {})) {
    for (const [pin, value] of Object.entries(values)) {
      if (value !== 'Z' && pins[node]?.[pin] === undefined) transitions.push({ node, pin, value: 'Z', time })
    }
  }
  return { state, wireSignals, diagnostics: result.diagnostics, transitions }
}
