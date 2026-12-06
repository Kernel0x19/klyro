import { describe, expect, it } from 'vitest'
import { createPldProgram, evaluatePld, fitPldOutput, stepPld, validatePldProgram } from '@klyro/core'
import { compileFsmToPld, fitKMapSop } from '@/lib/pld/imports'
import { pldPreset } from '@/lib/pld/presets'
import { generateStateTable } from '@/lib/fsm/stateTableGenerator'
import { FSM_PRESETS } from '@/lib/fsm/fsmPresets'
import type { SavedFSMState } from '@/lib/fsm/types'

describe('PAL and PLA', () => {
  it.each(['pal', 'pla'] as const)('runs the full adder on the %s profile', (device) => {
    const program = pldPreset('adder', device)
    expect(validatePldProgram(program)).toBeNull()
    for (let row = 0; row < 8; row++) {
      const bits = [2, 1, 0].map((shift) => ((row >> shift) & 1) === 1 ? 1 : 0)
      const total = bits.reduce<number>((sum, bit) => sum + bit, 0)
      expect(evaluatePld(program, bits).outputs).toEqual([total % 2, Number(total >= 2)])
    }
  })

  it('shares a PLA product term and rejects over-capacity PAL imports atomically', () => {
    expect(pldPreset('shared', 'pal').terms.filter((row) => row.enabled)).toHaveLength(4)
    expect(pldPreset('shared', 'pla').terms.filter((row) => row.enabled)).toHaveLength(3)
    const blank = createPldProgram('pal', ['A', 'B', 'C'])
    expect(fitPldOutput(blank, 0, [[0, 0, 0], [0, 0, 1], [0, 1, 0], [0, 1, 1], [1, 0, 0]])).toMatchObject({ error: expect.stringContaining('Not enough') })
    expect(blank.terms.some((term) => term.enabled)).toBe(false)
    const imported = fitKMapSop(blank, 0, ['A', 'B', 'C'], "A' B + C")
    expect(imported).toHaveProperty('program')
    if ('program' in imported && imported.program) expect(evaluatePld(imported.program, [0, 1, 0]).outputs).toEqual([1, 0])
  })

  it('matches every valid transition and outputs for the sequence detector', () => {
    const preset = FSM_PRESETS.find(({ name }) => name.includes('101'))!
    const fsm: SavedFSMState = { ...preset, encoding: 'binary', inputValues: {}, viewMode: 'diagram' }
    const fitted = compileFsmToPld(fsm)
    expect(fitted).toHaveProperty('program')
    if (!('program' in fitted) || !fitted.program) return
    const program = fitted.program
    const table = generateStateTable(fsm.states, fsm.transitions, fsm.inputs, fsm.outputs, fsm.machineType, fsm.encoding)
    for (const row of table.rows) {
      const input = fsm.inputs.map((name) => row.inputs[name] ?? 0)
      const registers = [...row.presentStateCode].map((bit): 0 | 1 => bit === '1' ? 1 : 0)
      const next = stepPld(program, input, 1, false, { clock: 0, registers })
      expect(next.state.registers.slice(0, table.numBits).join('')).toBe(row.nextStateCode)
      expect(next.sampled.slice(table.numBits)).toEqual(fsm.outputs.map((name) => row.outputs[name] ?? 0))
    }
    const reset = stepPld(program, [0], 0, true)
    const initial = fsm.states.find((state) => state.isInitial)!
    expect(reset.state.registers.slice(0, table.numBits).join('')).toBe(table.encodings[initial.id])
  })
})
