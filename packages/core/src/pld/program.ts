import type { LogicValue } from '../contracts/Signal'

export type PldDevice = 'pal' | 'pla' | 'registered'
export type PldLiteral = 0 | 1 | null
export interface PldProgram {
  version: 1
  device: PldDevice
  inputs: { name: string; feedback?: number }[]
  outputs: { name: string; mode: 'combinational' | 'registered'; initial: 0 | 1 }[]
  terms: { enabled: boolean; literals: PldLiteral[]; outputs: number[] }[]
}

export const pldProfiles = {
  pal: { inputs: 5, outputs: 2, terms: 8 },
  pla: { inputs: 5, outputs: 2, terms: 8 },
  registered: { inputs: 5, outputs: 4, terms: 16 },
} as const

export function createPldProgram(device: PldDevice = 'pal', names = ['A', 'B'], outputs = ['F', 'G']): PldProgram {
  return {
    version: 1, device,
    inputs: names.map((name) => ({ name })),
    outputs: outputs.map((name) => ({ name, mode: 'combinational', initial: 0 })),
    terms: Array.from({ length: pldProfiles[device].terms }, (_, index) => ({
      enabled: false,
      literals: names.map(() => null),
      outputs: device === 'pal' ? [Math.floor(index / 4)] : [],
    })),
  }
}

export function validatePldProgram(program: PldProgram): string | null {
  const profile = pldProfiles[program.device]
  if (program.version !== 1 || !Object.hasOwn(pldProfiles, program.device) || !profile || !Array.isArray(program.inputs) || !Array.isArray(program.outputs) ||
    !Array.isArray(program.terms) || program.inputs.length > profile.inputs ||
    program.outputs.length < 1 || program.outputs.length > profile.outputs ||
    (program.device === 'pal' && program.outputs.length !== profile.outputs) || program.terms.length !== profile.terms) {
    return 'The program does not fit this device profile.'
  }
  for (const ports of [program.inputs, program.outputs]) {
    const labels = ports.map((port) => typeof port?.name === 'string' ? port.name.toUpperCase() : '')
    if (labels.some((name) => !name || !/^[A-Z][A-Z0-9_]*$/.test(name)) || new Set(labels).size !== labels.length) {
      return 'Use unique input and output names beginning with a letter.'
    }
  }
  if (program.outputs.some(({ mode, initial }) =>
    (mode !== 'combinational' && (mode !== 'registered' || program.device !== 'registered')) ||
    (initial !== 0 && initial !== 1)) ||
    program.inputs.some(({ feedback }) => feedback !== undefined &&
      (!Number.isInteger(feedback) || program.outputs[feedback]?.mode !== 'registered'))) {
    return 'Feedback must reference a registered output.'
  }
  for (const [index, term] of program.terms.entries()) {
    if (typeof term?.enabled !== 'boolean' || !Array.isArray(term.literals) ||
      term.literals.length !== program.inputs.length || term.literals.some((bit) => bit !== null && bit !== 0 && bit !== 1) ||
      !Array.isArray(term.outputs) || term.outputs.some((output) => !Number.isInteger(output) || !program.outputs[output]) ||
      (program.device === 'pal' && (term.outputs.length !== 1 || term.outputs[0] !== Math.floor(index / 4)))) {
      return 'A product term has invalid literals or output connections.'
    }
  }
  return null
}

export function fitPldOutput(program: PldProgram, output: number, products: PldLiteral[][]) {
  if (!program.outputs[output] || products.some((term) => term.length !== program.inputs.length)) {
    return { error: 'The product terms do not match the device inputs and outputs.' } as const
  }
  const next = structuredClone(program)
  const pal = next.device === 'pal'
  for (const row of next.terms) {
    if (!row.outputs.includes(output)) continue
    if (!pal) row.outputs = row.outputs.filter((index) => index !== output)
    if (pal || !row.outputs.length) row.enabled = false
  }
  const unique = new Map(products.map((term) => [JSON.stringify(term), term]))
  for (const literals of unique.values()) {
    const shared = !pal && next.terms.find((row) => row.enabled && row.literals.every((literal, index) => literal === literals[index]))
    const row = shared || next.terms.find((row) => !row.enabled && (!pal || row.outputs[0] === output))
    if (!row) return { error: `Not enough product terms for ${program.outputs[output]?.name}.` } as const
    row.enabled = true
    row.literals = [...literals]
    if (!pal && !row.outputs.includes(output)) row.outputs.push(output)
  }
  const error = validatePldProgram(next)
  return error ? { error } as const : { program: next } as const
}

export function evaluatePld(program: PldProgram, values: readonly LogicValue[]) {
  const products = program.terms.map(({ enabled, literals }): LogicValue => {
    if (!enabled) return 0
    let unknown = false
    for (const [index, literal] of literals.entries()) {
      if (literal === null) continue
      const value = values[index]
      if (value === 'X' || value === 'Z' || value === undefined) unknown = true
      else if (value !== literal) return 0
    }
    return unknown ? 'X' : 1
  })
  const outputs = program.outputs.map((_, output): LogicValue => {
    const connected = products.filter((_, row) => program.terms[row]?.outputs.includes(output))
    return connected.includes(1) ? 1 : connected.includes('X') ? 'X' : 0
  })
  return { outputs, products }
}

export interface PldStepState {
  clock: 0 | 1
  registers: LogicValue[]
}

export function stepPld(program: PldProgram, external: LogicValue[], clock: 0 | 1, reset = false, previous?: PldStepState) {
  const registers = reset || !previous ? program.outputs.map(({ initial }) => initial) : previous.registers
  const read = (registers: LogicValue[]) => {
    let index = 0
    const inputs = program.inputs.map(({ feedback }) => feedback === undefined ? external[index++] ?? 'Z' : registers[feedback] ?? 'X')
    return evaluatePld(program, inputs)
  }
  const before = read(registers)
  const nextRegisters = !reset && (previous?.clock ?? 0) === 0 && clock === 1
    ? registers.map((value, index) => program.outputs[index]?.mode === 'registered' ? before.outputs[index] ?? 'X' : value)
    : registers
  const after = read(nextRegisters)
  const outputs = after.outputs.map((value, index) => program.outputs[index]?.mode === 'registered' ? nextRegisters[index] ?? 'X' : value)
  return { state: { clock, registers: nextRegisters }, outputs, sampled: before.outputs }
}
