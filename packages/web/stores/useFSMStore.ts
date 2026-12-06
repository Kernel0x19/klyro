/**
 * Klyro — Finite State Machine (FSM) State Store (Zustand)
 *
 * Central state store managing:
 * - State bubbles and directed transitions
 * - Moore & Mealy machine models
 * - State encoding schemes: Binary, Gray Code, One-Hot
 * - Input/Output signal registers and interactive simulation stepping
 * - Automatic re-derivation of State Tables and minimized Boolean SOP equations
 * - Preset loading and symmetrical layout arrangement
 */

import { create } from 'zustand'
import type {
  FSMState,
  SavedFSMState,
  FSMTransition,
  MachineType,
  NextStateEquation,
  StateEncoding,
  StateTableRow,
} from '@/lib/fsm/types'
import {
  deriveFSMEquations,
  MAX_FSM_INPUTS,
  generateStateTable,
} from '@/lib/fsm/stateTableGenerator'
import { getTransitionChoices, matchFSMCondition, parseFSMCondition } from '@/lib/fsm/conditions'
import { FSM_PRESETS } from '@/lib/fsm/fsmPresets'
import { applySymmetricalLayout } from '@/lib/fsm/fsmLayout'

interface FSMStoreState {

  states: FSMState[]
  transitions: FSMTransition[]
  inputs: string[]
  outputs: string[]
  machineType: MachineType
  encoding: StateEncoding
  activeStateId: string | null
  inputValues: Record<string, 0 | 1>
  viewMode: 'diagram' | 'asm' | 'split'
  tableRows: StateTableRow[]
  equations: NextStateEquation[]
  encodings: Record<string, string>
  numBits: number

  // Actions
  addState: (name?: string, x?: number, y?: number) => void
  updateState: (id: string, updates: Partial<FSMState>) => void
  moveState: (id: string, position: { x: number; y: number }) => void
  removeState: (id: string) => void
  setInitialState: (id: string) => void

  addTransition: (
    fromState: string,
    toState: string,
    condition?: string,
    mealyOutputs?: Record<string, 0 | 1>
  ) => void
  updateTransition: (id: string, updates: Partial<FSMTransition>) => void
  removeTransition: (id: string) => void
  removeElements: (stateIds: string[], transitionIds: string[]) => void

  setMachineType: (type: MachineType) => void
  setEncoding: (encoding: StateEncoding) => void
  addInput: (name: string) => string | null
  removeInput: (name: string) => void
  addOutput: (name: string) => void
  removeOutput: (name: string) => void
  setInputValue: (name: string, val: 0 | 1) => void

  stepClock: () => void
  resetSimulation: () => void
  setViewMode: (mode: 'diagram' | 'asm' | 'split') => void
  loadPreset: (presetId: string) => void
  layoutRevision: number
  arrangeSymmetrical: () => void
  reset: () => void
  loadSnapshot: (snapshot: SavedFSMState) => void
}

function recomputeAll(
  states: FSMState[],
  transitions: FSMTransition[],
  inputs: string[],
  outputs: string[],
  machineType: MachineType,
  encoding: StateEncoding
) {
  const { rows, numBits, encodings } = generateStateTable(
    states,
    transitions,
    inputs,
    outputs,
    machineType,
    encoding
  )
  const equations = deriveFSMEquations(rows, numBits, inputs, outputs)
  return { tableRows: rows, numBits, encodings, equations }
}

const defaultPreset = FSM_PRESETS[0]! // Sequence Detector 101

const initialRecompute = recomputeAll(
  defaultPreset.states,
  defaultPreset.transitions,
  defaultPreset.inputs,
  defaultPreset.outputs,
  defaultPreset.machineType,
  'binary'
)

export const useFSMStore = create<FSMStoreState>((set, get) => ({
  states: [...defaultPreset.states],
  transitions: [...defaultPreset.transitions],
  inputs: [...defaultPreset.inputs],
  outputs: [...defaultPreset.outputs],
  machineType: defaultPreset.machineType,
  encoding: 'binary',
  activeStateId: defaultPreset.states[0]?.id ?? null,
  inputValues: { m: 1, X: 1 },
  viewMode: 'diagram',
  tableRows: initialRecompute.tableRows,
  equations: initialRecompute.equations,
  encodings: initialRecompute.encodings,
  numBits: initialRecompute.numBits,

  layoutRevision: 0,

  addState: (name, x, y) => {
    const { states, transitions, inputs, outputs, machineType, encoding } = get()
    const nextIdx = states.length
    const id = crypto.randomUUID()
    const newState: FSMState = {
      id,
      name: name ?? `S${nextIdx}`,
      x: x ?? 100 + (nextIdx % 4) * 200,
      y: y ?? 150 + Math.floor(nextIdx / 4) * 160,
      isInitial: states.length === 0,
      mooreOutputs: {},
    }
    const arranged = applySymmetricalLayout(states)
    const onRing = states.every((state, index) => state.x === arranged[index]?.x && state.y === arranged[index]?.y)
    const newStates = x === undefined && y === undefined && onRing
      ? applySymmetricalLayout([...states, newState]) : [...states, newState]
    const activeStateId = get().activeStateId ?? (newState.isInitial ? id : null)
    set({
      states: newStates,
      layoutRevision: get().layoutRevision + 1,
      activeStateId,
      ...recomputeAll(newStates, transitions, inputs, outputs, machineType, encoding),
    })
  },

  updateState: (id, updates) => {
    const { states, transitions, inputs, outputs, machineType, encoding } = get()
    const newStates = states.map((s) => (s.id === id ? { ...s, ...updates } : s))
    set({
      states: newStates,
      ...recomputeAll(newStates, transitions, inputs, outputs, machineType, encoding),
    })
  },

  moveState: (id, { x, y }) => set((store) => {
    const state = store.states.find((item) => item.id === id)
    if (!state || (state.x === x && state.y === y)) return store
    return { states: store.states.map((item) => item.id === id ? { ...item, x, y } : item) }
  }),

  setInitialState: (id) => {
    const { states, transitions, inputs, outputs, machineType, encoding } = get()
    const newStates = states.map((s) => ({
      ...s,
      isInitial: s.id === id,
    }))
    set({
      states: newStates,
      activeStateId: id,
      ...recomputeAll(newStates, transitions, inputs, outputs, machineType, encoding),
    })
  },

  removeState: (id) => get().removeElements([id], []),

  addTransition: (fromState, toState, condition = '1', mealyOutputs = {}) => {
    const { states, transitions, inputs, outputs, machineType, encoding } = get()
    if (!parseFSMCondition(condition, inputs) || !states.some((state) => state.id === fromState) || !states.some((state) => state.id === toState)) return
    const id = crypto.randomUUID()
    const newTransition: FSMTransition = {
      id,
      fromState,
      toState,
      condition,
      mealyOutputs,
    }
    const newTransitions = [...transitions, newTransition]
    set({
      transitions: newTransitions,
      ...recomputeAll(states, newTransitions, inputs, outputs, machineType, encoding),
    })
  },

  updateTransition: (id, updates) => {
    const { states, transitions, inputs, outputs, machineType, encoding } = get()
    if (updates.condition !== undefined && !parseFSMCondition(updates.condition, inputs)) return
    const newTransitions = transitions.map((t) => (t.id === id ? { ...t, ...updates } : t))
    set({
      transitions: newTransitions,
      ...recomputeAll(states, newTransitions, inputs, outputs, machineType, encoding),
    })
  },

  removeTransition: (id) => get().removeElements([], [id]),

  removeElements: (stateIds, transitionIds) => {
    const { states, transitions, inputs, outputs, machineType, encoding, activeStateId } = get()
    const removedStates = new Set(stateIds)
    const removedTransitions = new Set(transitionIds)
    const remainingStates = states.filter((state) => !removedStates.has(state.id))
    const remainingTransitions = transitions.filter((transition) =>
      !removedTransitions.has(transition.id) && !removedStates.has(transition.fromState) && !removedStates.has(transition.toState),
    )
    if (remainingStates.length === states.length && remainingTransitions.length === transitions.length) return

    const initial = remainingStates.find((state) => state.isInitial) ?? remainingStates[0]
    const newStates = initial && !initial.isInitial
      ? remainingStates.map((state) => state.id === initial.id ? { ...state, isInitial: true } : state)
      : remainingStates
    set({
      states: newStates,
      transitions: remainingTransitions,
      activeStateId: activeStateId && !removedStates.has(activeStateId) ? activeStateId : initial?.id ?? null,
      ...recomputeAll(newStates, remainingTransitions, inputs, outputs, machineType, encoding),
    })
  },

  setMachineType: (type) => {
    const { states, transitions, inputs, outputs, encoding } = get()
    set({
      machineType: type,
      ...recomputeAll(states, transitions, inputs, outputs, type, encoding),
    })
  },

  setEncoding: (encoding) => {
    const { states, transitions, inputs, outputs, machineType } = get()
    set({
      encoding,
      ...recomputeAll(states, transitions, inputs, outputs, machineType, encoding),
    })
  },

  addInput: (name) => {
    const upper = name.trim().toUpperCase()
    if (!/^[A-Z][A-Z0-9_]*$/.test(upper) || /^(TRUE|FALSE|ALWAYS)$/.test(upper)) return 'Enter a valid input name.'
    const { states, transitions, inputs, outputs, machineType, encoding, inputValues } = get()
    if (inputs.some((input) => input.toUpperCase() === upper)) return 'That input already exists.'
    if (inputs.length >= MAX_FSM_INPUTS) return `Use up to ${MAX_FSM_INPUTS} FSM inputs.`
    const newInputs = [...inputs, upper]
    const newInputValues = { ...inputValues, [upper]: 0 as 0 | 1 }
    set({
      inputs: newInputs,
      inputValues: newInputValues,
      ...recomputeAll(states, transitions, newInputs, outputs, machineType, encoding),
    })
    return null
  },

  removeInput: (name) => {
    const { states, transitions, inputs, outputs, machineType, encoding, inputValues } = get()
    const newInputs = inputs.filter((i) => i !== name)
    const restInputValues = { ...inputValues }
    delete restInputValues[name]
    set({
      inputs: newInputs,
      inputValues: restInputValues,
      ...recomputeAll(states, transitions, newInputs, outputs, machineType, encoding),
    })
  },

  addOutput: (name) => {
    const upper = name.trim().toUpperCase()
    if (!upper) return
    const { states, transitions, inputs, outputs, machineType, encoding } = get()
    if (outputs.includes(upper)) return
    const newOutputs = [...outputs, upper]
    set({
      outputs: newOutputs,
      ...recomputeAll(states, transitions, inputs, newOutputs, machineType, encoding),
    })
  },

  removeOutput: (name) => {
    const { states, transitions, inputs, outputs, machineType, encoding } = get()
    const newOutputs = outputs.filter((o) => o !== name)
    set({
      outputs: newOutputs,
      ...recomputeAll(states, transitions, inputs, newOutputs, machineType, encoding),
    })
  },

  setInputValue: (name, val) => {
    const inputValues = { ...get().inputValues, [name]: val }
    set({ inputValues })
  },

  stepClock: () => {
    const { states, transitions, activeStateId, inputValues, inputs } = get()
    if (!activeStateId) return

    const currentState = states.find((s) => s.id === activeStateId)
    if (!currentState) return

    // Find first transition matching inputValues
    const outgoing = transitions.filter((t) => t.fromState === activeStateId && states.some((state) => state.id === t.toState))
    const matching = getTransitionChoices(outgoing, inputs)
      .find(({ condition }) => matchFSMCondition(condition, inputValues))?.transition

    if (matching) {
      set({ activeStateId: matching.toState })
    }
  },

  resetSimulation: () => {
    const { states } = get()
    const initial = states.find((s) => s.isInitial) ?? states[0]
    set({ activeStateId: initial?.id ?? null })
  },

  setViewMode: (mode) => {
    set({ viewMode: mode })
  },

  loadPreset: (presetId) => {
    const preset = FSM_PRESETS.find((p) => p.id === presetId)
    if (!preset) return
    const inputValues: Record<string, 0 | 1> = {}
    preset.inputs.forEach((inp) => {
      inputValues[inp] = 1
    })
    const initial = preset.states.find((s) => s.isInitial) ?? preset.states[0]
    set({
      states: [...preset.states],
      transitions: [...preset.transitions],
      inputs: [...preset.inputs],
      outputs: [...preset.outputs],
      machineType: preset.machineType,
      activeStateId: initial?.id ?? null,
      inputValues,
      ...recomputeAll(
        preset.states,
        preset.transitions,
        preset.inputs,
        preset.outputs,
        preset.machineType,
        get().encoding
      ),
    })
  },

  arrangeSymmetrical: () => {
    set((store) => ({ states: applySymmetricalLayout(store.states), layoutRevision: store.layoutRevision + 1 }))
  },

  loadSnapshot: (snapshot) => {
    const { states, transitions, inputs, outputs, machineType, encoding } = snapshot
    set({
      ...snapshot,
      activeStateId: (states.find((state) => state.isInitial) ?? states[0])?.id ?? null,
      ...recomputeAll(states, transitions, inputs, outputs, machineType, encoding),
    })
  },

  reset: () => {
    set({
      states: [],
      transitions: [],
      inputs: ['X'],
      outputs: ['Z'],
      activeStateId: null,
      inputValues: { X: 0 },
      machineType: 'mealy',
      encoding: 'binary',
      viewMode: 'diagram',
      tableRows: [],
      equations: [],
      encodings: {},
      numBits: 0,
    })
  },
}))
