import { getTransitionChoices } from './conditions'
import type { ASMBlock, ASMChartData, ASMEdge, FSMState, FSMTransition, MachineType, StateEncodingMap } from './types'

/** Builds an ordered decision chain with the same first-match behavior as the state table. */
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
  let nextY = 60

  for (const [index, state] of states.entries()) {
    const y = nextY
    const stateBlock = `asm-state-${state.id}`
    blocks.push({
      id: stateBlock, type: 'state', stateId: state.id, name: state.name,
      code: encodings[state.id] ?? '', outputs: machineType === 'moore' ? state.mooreOutputs : undefined,
      x: 290, y,
    })

    const choices = getTransitionChoices(transitions.filter((transition) =>
      transition.fromState === state.id && stateIndices.has(transition.toState)), inputNames)
    let previous = stateBlock
    let previousHandle: 'bottom' | 'left' = 'bottom'
    let fallthroughLabel: string | undefined
    let rowY = y + 100
    let hasDefault = false

    function connectToState(source: string, toState: string, sourceHandle: string, label?: string) {
      const targetIndex = stateIndices.get(toState) ?? index
      const backwards = targetIndex <= index
      const targetHandle = backwards ? 'left' : targetIndex === index + 1 ? 'top' : 'right'
      edges.push({
        id: `${source}-${toState}-${label ?? 'next'}`, source, target: `asm-state-${toState}`,
        sourceHandle, targetHandle, label, offset: backwards ? 47 + (index % 4) * 18 : 25,
      })
    }

    for (const { transition, condition } of choices) {
      const isTest = condition.kind === 'test'
      let branchSource = previous
      let branchHandle: string = previousHandle
      let branchLabel = fallthroughLabel
      if (isTest) {
        const id = `asm-dec-${transition.id}`
        const conditionText = condition.clauses.map(({ name, value }) => `${name}=${value}`).join(' & ')
        blocks.push({ id, type: 'decision', name: conditionText, x: 315, y: rowY })
        edges.push({ id: `${previous}-${id}`, source: previous, target: id, sourceHandle: previousHandle, targetHandle: 'top', label: fallthroughLabel })
        branchSource = id
        branchHandle = 'right'
        branchLabel = '1'
        previous = id
        previousHandle = 'left'
        fallthroughLabel = '0'
      } else {
        hasDefault = true
      }

      if (machineType === 'mealy' && outputNames.some((name) => transition.mealyOutputs[name] === 1)) {
        const outputBlock = `asm-cond-${transition.id}`
        blocks.push({ id: outputBlock, type: 'conditional_output', name: 'Outputs', x: 530, y: rowY, outputs: transition.mealyOutputs })
        edges.push({ id: `${branchSource}-${outputBlock}`, source: branchSource, target: outputBlock, sourceHandle: branchHandle, targetHandle: 'top', label: branchLabel })
        connectToState(outputBlock, transition.toState, 'bottom')
      } else {
        const handle = branchSource === stateBlock && (stateIndices.get(transition.toState) ?? index) <= index ? 'left' : branchHandle
        connectToState(branchSource, transition.toState, handle, branchLabel)
      }
      rowY += 115
    }

    if (!hasDefault && choices.length > 0) connectToState(previous, state.id, previousHandle, fallthroughLabel)
    nextY = Math.max(y + 240, rowY + 15)
  }

  return { blocks, edges }
}
