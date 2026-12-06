import { createPldProgram, fitPldOutput, type PldLiteral, type PldProgram } from '@klyro/core'
import type { SavedFSMState } from '@/lib/fsm/types'
import { generateStateTable } from '@/lib/fsm/stateTableGenerator'
import { parseSOP } from '@/lib/kmap/parseSOP'
import { findPrimeImplicants } from '@/lib/kmap/quineMcCluskey'
import { selectMinimalCover } from '@/lib/kmap/petrick'

export function fitKMapSop(program: PldProgram, output: number, names: string[], sop: string) {
  const empty = program.terms.every((row) => !row.enabled)
  const target = empty && program.device !== 'registered'
    ? createPldProgram(program.device, names, program.outputs.map(({ name }) => name)) : program
  const order = names.map((name) => target.inputs.findIndex((input) => input.name === name && input.feedback === undefined))
  if (target.inputs.length !== names.length || order.includes(-1)) {
    return { error: 'The program inputs must match the K-Map variable names.' } as const
  }
  const parsed = parseSOP(sop, names)
  if (!parsed.terms) return { error: parsed.error } as const
  const terms = parsed.terms.map((term) => {
    const bits = target.inputs.map((): PldLiteral => null)
    for (const { varIndex, inverted } of term) bits[order[varIndex]!] = inverted ? 0 : 1
    return bits
  })
  return fitPldOutput(target, output, terms)
}

export function compileFsmToPld(fsm: SavedFSMState) {
  const { rows, numBits, encodings } = generateStateTable(fsm.states, fsm.transitions, fsm.inputs, fsm.outputs, fsm.machineType, fsm.encoding)
  const width = fsm.inputs.length + numBits
  if (!rows.length || !numBits || width > 5 || numBits + fsm.outputs.length > 4) {
    return { error: 'FSM import needs a state and at most five total inputs (including state bits) and four output equations.' } as const
  }
  const initial = fsm.states.find((state) => state.isInitial) ?? fsm.states[0]!
  const resetCode = encodings[initial.id]!
  const reserved = new Set([...fsm.inputs, ...fsm.outputs].map((name) => name.toUpperCase()))
  function nextLabel(prefix: string, index: number) {
    let label = `${prefix}${index}`
    while (reserved.has(label)) label = '_' + label
    if (label.startsWith('_')) label = 'STATE' + label
    while (reserved.has(label)) label += '_'
    reserved.add(label)
    return label
  }
  const stateInputs = Array.from({ length: numBits }, (_, i) => nextLabel('Q', numBits - i - 1))
  const registers = stateInputs.map((_, i) => nextLabel('D', numBits - i - 1))
  const names = [...fsm.inputs, ...stateInputs]
  let program = createPldProgram('registered', names, [...registers, ...fsm.outputs])
  program.inputs = program.inputs.map((input, index) => index < fsm.inputs.length ? input : { ...input, feedback: index - fsm.inputs.length })
  program.outputs = program.outputs.map((output, index) => index >= numBits ? output :
    { ...output, mode: 'registered', initial: resetCode[index] === '1' ? 1 : 0 })
  const byAddress = new Map(rows.map((row) => [
    Number.parseInt(fsm.inputs.map((name) => row.inputs[name] ?? 0).join('') + row.presentStateCode, 2), row,
  ]))
  for (let output = 0; output < program.outputs.length; output++) {
    const minterms = Array.from({ length: 1 << width }, (_, value) => value).filter((address) => {
      const row = byAddress.get(address)
      if (output < numBits) return (row?.nextStateCode ?? resetCode)[output] === '1'
      return row?.outputs[fsm.outputs[output - numBits]!] === 1
    })
    const { cover } = selectMinimalCover(findPrimeImplicants(minterms, [], width, names), minterms)
    const terms = cover.map(({ mask, value }) => names.map((_, index): PldLiteral => {
      const bit = 1 << (width - index - 1)
      return mask & bit ? null : value & bit ? 1 : 0
    }))
    const result = fitPldOutput(program, output, terms)
    if (!result.program) return result
    program = result.program
  }
  return { program } as const
}
