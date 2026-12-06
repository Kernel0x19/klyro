'use client'

import { useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { createPldProgram, evaluatePld, stepPld, pldProfiles, type PldDevice, type PldProgram, type PldStepState } from '@klyro/core'
import { usePldStore } from '@/stores/usePldStore'
import { useKMapStore } from '@/stores/useKMapStore'
import { useFSMStore } from '@/stores/useFSMStore'
import { useBoardStore } from '@/stores/useBoardStore'
import { compileFsmToPld, fitKMapSop } from '@/lib/pld/imports'
import { pldPreset } from '@/lib/pld/presets'
import { getICDefinition } from '@/lib/icLibrary'
import { outputEquation } from '@/lib/pld/equations'
import PldSchematic from './PldSchematic'

const button = 'fsm-action cursor-pointer justify-center'
const select = 'rounded-md border border-border-theme bg-bg px-2 py-1.5 text-sm text-text-primary'
const td = 'border-b border-border-theme px-3 py-2 text-center'

export default function PldModule() {
  const program = usePldStore((store) => store.program)
  const setProgram = usePldStore((store) => store.setProgram)
  const [view, setView] = useState<'matrix' | 'schematic'>('matrix')
  const [target, setTarget] = useState(0)
  const [preview, setPreview] = useState<{ source: PldProgram; result: PldProgram; label: string } | null>(null)
  const [error, setError] = useState('')
  const router = useRouter()
  const pathname = usePathname()
  const used = program.terms.filter((row) => row.enabled).length
  const pal = program.device === 'pal'
  const registered = program.device === 'registered'
  const showSchematic = !registered && view === 'schematic'
  const canApplyPreview = preview !== null && preview.source === program

  function replace(next: PldProgram) {
    if (used && !window.confirm('Replace the current PLD program?')) return
    setTarget(0)
    setProgram(next)
    setPreview(null)
    setError('')
  }

  function update(edit: (next: PldProgram) => void) {
    const next = structuredClone(program)
    edit(next)
    setProgram(next)
    setPreview(null)
    setError('')
  }

  function importProgram(type: 'kmap' | 'fsm') {
    const map = useKMapStore.getState()
    const result = type === 'fsm' ? compileFsmToPld(useFSMStore.getState())
      : fitKMapSop(program, target, map.variableNames.slice(0, map.variables), map.minimalSOP)
    if ('program' in result && result.program) {
      setPreview({ source: program, result: result.program, label: type === 'fsm' ? 'FSM program' : program.outputs[target]?.name ?? 'K-Map SOP' })
      setError('')
    } else {
      setPreview(null)
      setError('error' in result ? result.error ?? 'The design does not fit.' : 'The design does not fit.')
    }
  }

  function placeOnBoard() {
    const board = useBoardStore.getState()
    const slot = board.icSlots.find((slot) => !slot.icDefinition)
    const definition = getICDefinition('KLYRO-PLD')
    if (!slot || !definition) {
      setError('Free a Board socket before placing this program.')
      return
    }
    board.assignIC(slot.slotId, { ...definition, partNumber: definition.part, pldProgram: structuredClone(program) })
    router.push(pathname, { scroll: false })
  }

  return (
    <main className="fsm-workspace flex-1 overflow-auto bg-bg text-text-primary">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div><h1 className="text-2xl font-bold">Programmable logic</h1>
            <p className="text-sm text-text-secondary">{pal ? 'Program the AND plane. Each output has four fixed OR connections.' : 'Program both planes and share product terms across outputs.'}</p>
          </div>
          <div className="text-right">
            <button className={button} onClick={placeOnBoard}>Place on Board</button>
            <p className="mt-1 text-xs text-text-secondary">Board pins use input and output column order.</p>
          </div>
        </header>
        <div className="flex flex-wrap items-end gap-3 rounded-lg border border-border-theme bg-surface p-3">
          <label className="grid gap-1 text-xs font-semibold">Device
            <select className={select} value={program.device} onChange={(event) => replace(createPldProgram(event.target.value as PldDevice))}>
              <option value="pal">PAL</option><option value="pla">PLA</option><option value="registered">Registered PLD</option>
            </select>
          </label>
          {!registered && <label className="grid gap-1 text-xs font-semibold">Inputs
            <select className={select} value={program.inputs.length} onChange={(event) => replace(createPldProgram(program.device, ['A', 'B', 'C', 'D', 'E'].slice(0, Number(event.target.value))))}>
              {[2, 3, 4, 5].map((count) => <option key={count}>{count}</option>)}
            </select>
          </label>}
          <button className={button} onClick={() => replace(pldPreset('shared', program.device))}>Shared-term example</button>
          <button className={button} onClick={() => replace(pldPreset('adder', program.device))}>Full adder</button>
          <label className="grid gap-1 text-xs font-semibold sm:ml-auto">K-Map destination
            <select className={select} value={target} onChange={(event) => { setTarget(Number(event.target.value)); setPreview(null) }}>
              {program.outputs.map(({ name }, index) => <option value={index} key={name}>{name}</option>)}
            </select>
          </label>
          <button className={button} onClick={() => importProgram('kmap')}>Preview K-Map import</button>
          <button className={button} onClick={() => importProgram('fsm')}>Preview FSM import</button>
        </div>
        {error && <p role="alert" className="rounded-md border border-red-500/50 px-3 py-2 text-sm">{error}</p>}
        {canApplyPreview && (
          <div className="flex flex-wrap items-center gap-3 rounded-md border border-border-theme bg-surface px-3 py-2">
            <p className="mr-auto text-sm">{preview.label} fits using {preview.result.terms.filter((term) => term.enabled).length} / {pldProfiles[preview.result.device].terms} product terms.</p>
            <button className={button} onClick={() => setPreview(null)}>Cancel</button>
            <button className={button + ' fsm-primary-action'} onClick={() => { setProgram(preview.result); setTarget(0); setPreview(null) }}>Apply import</button>
          </div>
        )}
        <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
          <section className="min-w-0 self-start rounded-lg border border-border-theme">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-lg border-b border-border-theme bg-surface px-4 py-3">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 className="font-bold">{showSchematic ? 'Circuit schematic' : 'Product-term matrix'}</h2>
                <span className="text-xs text-text-secondary">{used} / {program.terms.length} enabled</span>
              </div>
              {!registered && <div role="group" aria-label="PLD view" className="fsm-choice-group">
                <button type="button" className="fsm-choice cursor-pointer" aria-pressed={view === 'matrix'}
                  onClick={() => setView('matrix')}>Matrix</button>
                <button type="button" className="fsm-choice cursor-pointer" aria-pressed={view === 'schematic'}
                  onClick={() => setView('schematic')}>Schematic</button>
              </div>}
            </div>
            {showSchematic ? <PldSchematic program={program} /> : <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-surface"><tr><th colSpan={2} />
                  <th colSpan={program.inputs.length} className="border-l border-border-theme py-2">AND plane</th>
                  <th colSpan={program.outputs.length} className="border-l border-border-theme">OR plane{pal ? ' (fixed)' : ''}</th>
                </tr><tr><th className={td}>Term</th><th className={td}>Enabled</th>
                  {program.inputs.map(({ name, feedback }) => <th className={td} key={name}>{name}{feedback !== undefined ? ' ↶' : ''}</th>)}
                  {program.outputs.map(({ name }) => <th className={td + ' bg-surface'} key={name}>{name}</th>)}
                </tr></thead>
                <tbody>{program.terms.map((row, index) => <tr key={index}>
                  <th scope="row" className={td}>P{index + 1}</th>
                  <td className={td}><input aria-label={`Enable P${index + 1}`} type="checkbox" checked={row.enabled}
                    onChange={(event) => update((next) => { next.terms[index]!.enabled = event.target.checked })} /></td>
                  {row.literals.map((value, input) => <td className={td} key={input}>
                    <select className={select} aria-label={`P${index + 1} ${program.inputs[input]?.name}`} value={value ?? '-'}
                      onChange={(event) => update((next) => { next.terms[index]!.literals[input] = event.target.value === '-' ? null : event.target.value === '1' ? 1 : 0 })}>
                      <option value="-">–</option><option value="1">1</option><option value="0">0</option>
                    </select></td>)}
                  {program.outputs.map(({ name }, output) => <td className={td + ' bg-surface/60'} key={name}>
                    {pal ? <span aria-label={row.outputs.includes(output) ? 'Connected' : 'Disconnected'}>{row.outputs.includes(output) ? '●' : '–'}</span>
                      : <input type="checkbox" aria-label={`P${index + 1} to ${name}`} checked={row.outputs.includes(output)}
                        onChange={(event) => update((next) => {
                          const term = next.terms[index]!
                          term.outputs = event.target.checked ? [...term.outputs, output] : term.outputs.filter((index) => index !== output)
                        })} />}
                  </td>)}
                </tr>)}</tbody>
              </table>
            </div>}
          </section>
          <div className="min-w-0 space-y-4">
            <section className="rounded-lg border border-border-theme bg-surface p-4">
              <h2 className="mb-2 font-bold">Equations</h2>
              {program.outputs.map(({ name, mode }, index) => <p key={name} className="break-words py-1 font-mono text-sm">{name}{mode === 'registered' ? ' (next)' : ''} = {outputEquation(program, index)}</p>)}
            </section>
            {registered && <section className="space-y-2 rounded-lg border border-border-theme bg-surface p-4">
              <h2 className="font-bold">Registers and feedback</h2>
              {program.outputs.map((port, index) => <div key={port.name} className="flex flex-wrap items-center gap-2 text-xs">
                <label className="flex items-center gap-2">{port.name}
                  <select className={select} value={port.mode} onChange={(event) => update((next) => {
                    const mode = event.target.value === 'registered' ? 'registered' : 'combinational'
                    next.outputs[index]!.mode = mode
                    if (mode === 'combinational') for (const input of next.inputs) if (input.feedback === index) delete input.feedback
                  })}><option value="combinational">Combinational</option><option value="registered">Registered</option></select>
                </label>
                {port.mode === 'registered' && <label className="flex items-center gap-2">Reset
                  <select className={select} value={port.initial} onChange={(event) => update((next) => { next.outputs[index]!.initial = event.target.value === '1' ? 1 : 0 })}>
                    <option value="0">0</option><option value="1">1</option>
                  </select>
                </label>}
              </div>)}
              {program.inputs.map((port, index) => <label key={port.name} className="flex items-center gap-2 text-xs">{port.name} source
                <select className={select} value={port.feedback ?? ''} onChange={(event) => update((next) => {
                  if (event.target.value === '') delete next.inputs[index]!.feedback
                  else next.inputs[index]!.feedback = Number(event.target.value)
                })}><option value="">External input</option>
                  {program.outputs.map((output, i) => output.mode === 'registered' && <option key={output.name} value={i}>{output.name} feedback</option>)}
                </select>
              </label>)}
            </section>}
            {registered && <RegisteredPanel key={JSON.stringify(program)} program={program} />}
            <section className="rounded-lg border border-border-theme">
              <h2 className="border-b border-border-theme bg-surface px-4 py-3 font-bold">{registered ? 'Combinational truth table' : 'Truth table'}</h2>
              <div className="max-h-72 overflow-auto">
                <table className="w-full font-mono text-xs">
                  <thead className="sticky top-0 bg-surface"><tr>{[...program.inputs, ...program.outputs].map(({ name }, i) => <th className={td} key={i}>{name}</th>)}</tr></thead>
                  <tbody>{Array.from({ length: 2 ** program.inputs.length }, (_, index) => {
                    const values = program.inputs.map((_, input) => ((index >> (program.inputs.length - input - 1)) & 1) === 1 ? 1 : 0)
                    const bits = [...values, ...evaluatePld(program, values).outputs]
                    return <tr key={index}>{bits.map((bit, i) => <td key={i} className={td}>{bit}</td>)}</tr>
                  })}</tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  )
}

function RegisteredPanel({ program }: { program: PldProgram }) {
  const external = program.inputs.filter(({ feedback }) => feedback === undefined)
  const [inputs, setInputs] = useState<(0 | 1)[]>(external.map(() => 0))
  const [state, setState] = useState<PldStepState>()
  const [trace, setTrace] = useState<string[]>([])
  const result = stepPld(program, inputs, 0, false, state)

  function pulse() {
    const next = stepPld(program, inputs, 1, false, result.state)
    setState(stepPld(program, inputs, 0, false, next.state).state)
    const edgeOutputs = program.outputs.map(({ mode }, index) =>
      mode === 'registered' ? next.outputs[index] : next.sampled[index])
    setTrace((history) => [...history.slice(-7), `${inputs.join('') || '–'} → ${edgeOutputs.join('')}`])
  }

  return <section className="rounded-lg border border-border-theme bg-surface p-4">
    <h2 className="mb-3 font-bold">Registered simulation</h2>
    <div className="flex flex-wrap gap-2">{external.map(({ name }, i) => <button key={name} className={button} aria-pressed={inputs[i] === 1}
      onClick={() => setInputs((values) => values.map((value, index) => index === i ? (value === 1 ? 0 : 1) : value))}>{name}={inputs[i]}</button>)}
      <button className={button + ' fsm-primary-action'} onClick={pulse}>Pulse clock</button>
      <button className={button} onClick={() => { setState(undefined); setTrace([]) }}>Reset</button>
    </div>
    <p className="mt-3 font-mono text-sm" aria-live="polite">{program.outputs.map(({ name }, i) => `${name}=${result.outputs[i]}`).join(' · ')}</p>
    {trace.length > 0 && <ol aria-label="Clock trace" className="mt-2 font-mono text-xs text-text-secondary">{trace.map((row, i) => <li key={i}>{row}</li>)}</ol>}
  </section>
}
