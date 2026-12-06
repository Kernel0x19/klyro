import { getTransitionChoices, matchFSMCondition } from './conditions'
import { generateInputCombinations } from './stateTableGenerator'
import type { ASMBlock, ASMBlockType, ASMChartData, ASMEdge, FSMState, FSMTransition, MachineType, StateEncodingMap } from './types'

export const asmBlockSize: Record<ASMBlockType, { width: number; height: number }> = {
  state: { width: 180, height: 52 },
  decision: { width: 130, height: 54 },
  conditional_output: { width: 144, height: 60 },
}

type Side = 'left' | 'right'
type Exit = { block: ASMBlock; handle: Side | 'bottom'; label?: '0' | '1' | undefined }

const centerX = 380
const blockGap = 18
const stateGap = 26

/** Charts the same first-match transitions that the machine executes. */
export function generateASMChart(
  states: FSMState[],
  transitions: FSMTransition[],
  inputNames: string[],
  outputNames: string[],
  machineType: MachineType,
  encodings: StateEncodingMap,
): ASMChartData {
  const blocks: ASMBlock[] = []
  const edges: ASMEdge[] = []
  const stateIndices = new Map(states.map((state, index) => [state.id, index]))
  const combinations = generateInputCombinations(inputNames)
  const rails: Record<Side, [number, number][][]> = { left: [], right: [] }
  let nextY = 60

  function laneBetween(source: number, target: number, side: Side) {
    const lanes = rails[side]
    const interval: [number, number] = [Math.min(source, target), Math.max(source, target)]
    let lane = lanes.findIndex((intervals) =>
      intervals.every(([low, high]) => interval[1] < low || interval[0] > high))
    if (lane === -1) lane = lanes.length
    const intervals = lanes[lane] ??= []
    intervals.push(interval)
    return side === 'left' ? 218 - lane * 20 : 542 + lane * 20
  }

  for (const [index, state] of states.entries()) {
    const root: ASMBlock = {
      id: `asm-state-${state.id}`, type: 'state', stateId: state.id, name: state.name,
      code: encodings[state.id] ?? '', outputs: machineType === 'moore' ? state.mooreOutputs : undefined,
      x: centerX - asmBlockSize.state.width / 2, y: nextY,
    }
    blocks.push(root)
    let bottom = root.y + asmBlockSize.state.height
    let remaining = combinations.length ? combinations : null
    let exit: Exit | undefined = { block: root, handle: 'bottom' }
    const choices = getTransitionChoices(transitions.filter((transition) =>
      transition.fromState === state.id && stateIndices.has(transition.toState)), inputNames)

    const addBlock = (block: ASMBlock) => {
      blocks.push(block)
      bottom = Math.max(bottom, block.y + asmBlockSize[block.type].height)
      return block
    }

    function addEdge(source: Exit, target: string, targetHandle: string, laneX?: number, sourceHandle = source.handle as string) {
      edges.push({
        id: `${source.block.id}:${source.label ?? 'next'}:${target}`, source: source.block.id, target,
        sourceHandle, targetHandle, label: source.label, laneX,
      })
    }

    function connectToState(source: Exit, toState: string, preferredSide?: Side) {
      const targetIndex = stateIndices.get(toState) ?? index
      const side = preferredSide ?? (source.handle === 'bottom' ? undefined : source.handle)
      if (!side && targetIndex === index + 1) {
        addEdge(source, `asm-state-${toState}`, 'top')
      } else {
        const rail = side ?? (targetIndex <= index ? 'left' : 'right')
        const handle = source.block === root ? `${rail}-out` : source.handle
        addEdge(source, `asm-state-${toState}`, rail, laneBetween(index, targetIndex, rail), handle)
      }
    }

    for (const { transition, condition } of choices) {
      if (!exit) break
      let test = condition.kind === 'test' ? condition : undefined
      if (test && remaining) {
        // Keep only the input combinations that can reach the fallthrough.
        // If every remaining input matches, its destination is already determined.
        const failed = remaining.filter((inputs) => !matchFSMCondition(condition, inputs))
        if (failed.length === remaining.length) continue
        remaining = failed
        if (!failed.length) test = undefined
      }

      let branch: Exit = exit
      exit = undefined
      if (test) {
        const single = test.clauses.length === 1 ? test.clauses[0] : undefined
        const testedValue = single?.value ?? 1
        const decision = addBlock({
          id: `asm-dec-${transition.id}`, type: 'decision',
          name: single?.name ?? test.clauses.map(({ name, value }) => `${name}=${value}`).join(' & '),
          x: centerX - asmBlockSize.decision.width / 2, y: bottom + blockGap,
        })
        addEdge(branch, decision.id, 'top')
        branch = { block: decision, handle: testedValue ? 'right' : 'left', label: testedValue ? '1' : '0' }
        exit = { block: decision, handle: testedValue ? 'left' : 'right', label: testedValue ? '0' : '1' }
      }

      const asserted = Object.fromEntries(outputNames.filter((name) => transition.mealyOutputs[name] === 1).map((name) => [name, 1] as const))
      if (machineType === 'mealy' && Object.keys(asserted).length) {
        const side = branch.handle === 'bottom' ? undefined : branch.handle
        const width = asmBlockSize.conditional_output.width
        const outputBlock = addBlock({
          id: `asm-cond-${transition.id}`, type: 'conditional_output', name: 'Outputs', outputs: asserted,
          x: side === 'left' ? 43 : side === 'right' ? 574 : centerX - width / 2,
          y: side ? branch.block.y + 1 : bottom + blockGap,
        })
        addEdge(branch, outputBlock.id, side === 'left' ? 'right' : side === 'right' ? 'left' : 'top')
        connectToState({ block: outputBlock, handle: 'bottom' }, transition.toState, side)
      } else {
        connectToState(branch, transition.toState)
      }
    }

    if (exit) connectToState(exit, state.id)
    nextY = bottom + stateGap
  }

  return { blocks, edges }
}
