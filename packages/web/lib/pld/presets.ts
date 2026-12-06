import { createPldProgram, fitPldOutput, type PldDevice, type PldLiteral } from '@klyro/core'

export function pldPreset(preset: 'shared' | 'adder', device: PldDevice) {
  const shared = preset === 'shared'
  const names = shared ? ['A', 'B', 'C', 'D'] : ['A', 'B', 'C']
  const outputs = shared ? ['F', 'G'] : ['SUM', 'CARRY']
  const products: PldLiteral[][][] = shared
    ? [[[1, 1, null, null], [null, null, 1, null]], [[1, 1, null, null], [null, null, null, 1]]]
    : [[[0, 0, 1], [0, 1, 0], [1, 0, 0], [1, 1, 1]], [[1, 1, null], [1, null, 1], [null, 1, 1]]]
  let program = createPldProgram(device, names, outputs)
  for (const [output, terms] of products.entries()) {
    const fitted = fitPldOutput(program, output, terms)
    if (fitted.program) program = fitted.program
  }
  return program
}
