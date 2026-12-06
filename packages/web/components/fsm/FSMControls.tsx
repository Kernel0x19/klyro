'use client'
import { useToastStore } from '@/stores/useToastStore'
import { useId, useState } from 'react'
import { useFSMStore } from '@/stores/useFSMStore'
import { FSM_PRESETS } from '@/lib/fsm/fsmPresets'
import { exportReactFlowToPng } from '@/lib/fsm/fsmExport'
import { asmBlockSize, generateASMChart } from '@/lib/fsm/asmGenerator'
import {
  Plus,
  Play,
  RotateCcw,
  Download,
  LayoutGrid,
  GitBranch,
  Columns,
  Sparkles,
} from 'lucide-react'

interface FSMControlsProps {
  projectId?: string | undefined
}

export default function FSMControls({ projectId }: FSMControlsProps) {
  const presetId = useId()
  const machineType = useFSMStore((s) => s.machineType)
  const setMachineType = useFSMStore((s) => s.setMachineType)
  const viewMode = useFSMStore((s) => s.viewMode)
  const setViewMode = useFSMStore((s) => s.setViewMode)
  const addState = useFSMStore((s) => s.addState)
  const states = useFSMStore((s) => s.states)
  const transitions = useFSMStore((s) => s.transitions)
  const inputs = useFSMStore((s) => s.inputs)
  const outputs = useFSMStore((s) => s.outputs)
  const encodings = useFSMStore((s) => s.encodings)
  const addInput = useFSMStore((s) => s.addInput)
  const inputValues = useFSMStore((s) => s.inputValues)
  const setInputValue = useFSMStore((s) => s.setInputValue)
  const stepClock = useFSMStore((s) => s.stepClock)
  const resetSimulation = useFSMStore((s) => s.resetSimulation)
  const loadPreset = useFSMStore((s) => s.loadPreset)
  const arrangeSymmetrical = useFSMStore((s) => s.arrangeSymmetrical)
  const reset = useFSMStore((s) => s.reset)
  const hasStates = states.length > 0
  const canClear = hasStates || machineType !== 'mealy' || inputs.length !== 1 || inputs[0] !== 'X' || inputValues.X !== 0

  const [newInpName, setNewInpName] = useState('')
  const [showAddInp, setShowAddInp] = useState(false)

  async function handleExportPNG() {
    const isDark = document.documentElement.getAttribute('data-theme') !== 'light'
    const namePrefix = projectId ? `klyro-fsm-${projectId}` : 'klyro-fsm'

    try {
      if (viewMode === 'diagram' || viewMode === 'split') {
        const diagramEl = document.getElementById('fsm-diagram-canvas')
        if (diagramEl) {
          const nodes = states.map((s) => ({
            position: { x: s.x, y: s.y },
            width: 96,
            height: 96,
          }))
          await exportReactFlowToPng(
            diagramEl,
            nodes,
            viewMode === 'split' ? `${namePrefix}-diagram.png` : `${namePrefix}.png`,
            isDark
          )
        }
      }

      if (viewMode === 'asm' || viewMode === 'split') {
        const asmEl = document.getElementById('fsm-asm-canvas')
        if (asmEl) {
          const { blocks, edges } = generateASMChart(
            states,
            transitions,
            inputs,
            outputs,
            machineType,
            encodings
          )
          const nodes = blocks.map((b) => ({
            position: { x: b.x, y: b.y },
            ...asmBlockSize[b.type],
          }))
          for (const { laneX } of edges) {
            if (laneX !== undefined) nodes.push({ position: { x: laneX, y: blocks[0]?.y ?? 0 }, width: 1, height: 1 })
          }
          await exportReactFlowToPng(
            asmEl,
            nodes,
            viewMode === 'split' ? `${namePrefix}-asm.png` : `${namePrefix}.png`,
            isDark
          )
        }
      }
    } catch (err) {
      console.error('FSM PNG export failed:', err)
      useToastStore.getState().showToast('Could not export the diagram as PNG.')
    }
  }

  function handleCreateInput() {
    if (newInpName.trim()) {
      const error = addInput(newInpName)
      if (error) {
        useToastStore.getState().showToast(error)
        return
      }
      setNewInpName('')
      setShowAddInp(false)
    }
  }


  const views = [
    { id: 'diagram', label: 'Diagram', icon: GitBranch },
    { id: 'asm', label: 'ASM Chart', icon: LayoutGrid },
    { id: 'split', label: 'Split', icon: Columns },
  ] as const

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-border-theme bg-surface px-4 py-2 font-mono text-xs">
      <div className="flex items-center gap-1.5" role="group" aria-label="Machine model">
        <span className="fsm-control-label">Model</span>
        <div className="fsm-choice-group">
          {(['mealy', 'moore'] as const).map((model) => (
            <button key={model} type="button" className="fsm-choice capitalize" aria-pressed={machineType === model}
              onClick={() => setMachineType(model)}>{model}</button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-1.5" role="group" aria-label="FSM view">
        <span className="fsm-control-label">View</span>
        <div className="fsm-choice-group">
          {views.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" className="fsm-choice" aria-pressed={viewMode === id}
              onClick={() => setViewMode(id)}><Icon size={12} />{label}</button>
          ))}
        </div>
      </div>

      <div className="flex min-w-0 items-center gap-1.5">
        <label htmlFor={presetId} className="fsm-control-label">Preset</label>
        <select
          id={presetId}
          value=""
          onChange={(event) => {
            const preset = event.currentTarget.value
            if (preset && (!hasStates || window.confirm('Replace the current FSM with this preset?'))) loadPreset(preset)
          }}
          className="fsm-action h-7 max-w-64 min-w-0 bg-bg text-text-primary"
        >
          <option value="" disabled>Choose a preset…</option>
          {FSM_PRESETS.map((preset) => <option key={preset.id} value={preset.id}>{preset.name}</option>)}
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Input values">
        <span className="fsm-control-label">Inputs</span>
        {inputs.map((input) => {
          const high = inputValues[input] === 1
          return (
            <button key={input} type="button" className="fsm-choice border border-border-theme" aria-pressed={high}
              title={`Toggle input ${input}`} onClick={() => setInputValue(input, high ? 0 : 1)}>{input}={high ? 1 : 0}</button>
          )
        })}
        {showAddInp ? (
          <form className="flex items-center gap-1" onSubmit={(event) => { event.preventDefault(); handleCreateInput() }}>
            <input value={newInpName} onChange={(event) => setNewInpName(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Escape') { setShowAddInp(false); setNewInpName('') } }}
              aria-label="Input name" placeholder="Name" className="fsm-action w-16 bg-bg" autoFocus />
            <button type="submit" className="fsm-action">Add</button>
          </form>
        ) : (
          <button type="button" onClick={() => setShowAddInp(true)} aria-label="Add input variable" className="fsm-action px-1.5">
            <Plus size={13} />
          </button>
        )}
      </div>

      <div className="flex items-center gap-1.5" role="group" aria-label="FSM simulation">
        <button type="button" onClick={stepClock} disabled={!hasStates} className="fsm-action fsm-primary-action">
          <Play size={12} /> Pulse Clock
        </button>
        <button type="button" onClick={resetSimulation} disabled={!hasStates} title="Reset simulation to initial state"
          aria-label="Reset simulation" className="fsm-action px-1.5"><RotateCcw size={13} /></button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 xl:ml-auto">
        <button type="button" onClick={arrangeSymmetrical} disabled={states.length < 2} className="fsm-action">
          <Sparkles size={12} /> Symmetrical Layout
        </button>
        <button type="button" onClick={() => addState()} className="fsm-action fsm-primary-action">
          <Plus size={13} /> Add State
        </button>
        <button type="button" onClick={handleExportPNG} disabled={!hasStates} className="fsm-action">
          <Download size={12} /> Export PNG
        </button>
        <button type="button" onClick={() => { if (window.confirm('Clear the current FSM?')) reset() }} disabled={!canClear}
          className="fsm-action hover:text-red-600 dark:hover:text-red-300">
          <RotateCcw size={12} /> Clear FSM
        </button>
      </div>
    </div>
  )
}
