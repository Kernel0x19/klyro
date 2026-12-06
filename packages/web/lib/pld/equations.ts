import type { PldProgram } from '@klyro/core'

export function productLiterals(inputs: PldProgram['inputs'], literals: PldProgram['terms'][number]['literals']) {
  return inputs.flatMap(({ name }, index) => {
    const literal = literals[index]
    return literal === undefined || literal === null ? [] : [literal === 0 ? `${name}'` : name]
  })
}

export function outputEquation(program: PldProgram, output: number) {
  return program.terms
    .filter((term) => term.enabled && term.outputs.includes(output))
    .map((term) => productLiterals(program.inputs, term.literals).join(' · ') || '1')
    .join(' + ') || '0'
}
