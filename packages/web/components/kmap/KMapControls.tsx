'use client'
import { useEffect, useRef, useState } from 'react'
import { ArrowDownToLine, Download, RotateCcw } from 'lucide-react'
import { toPng } from 'html-to-image'
import { useKMapStore, type VarCount } from '@/stores/useKMapStore'
import { useToastStore } from '@/stores/useToastStore'

const variableCounts: VarCount[] = [2, 3, 4, 5]
const fillActions = [
  { label: 'All 0', title: 'Set all cells to 0', run: () => useKMapStore.getState().fillAll(0) },
  { label: 'All 1', title: 'Set all cells to 1', run: () => useKMapStore.getState().fillAll(1) },
  { label: 'Invert', title: 'Invert 0 and 1 cells', run: () => useKMapStore.getState().invertCells() },
]

function VarNameInput({ value, index }: { value: string; index: number }) {
  const [draft, setDraft] = useState(value)
  const cancelled = useRef(false)

  useEffect(() => setDraft(value), [value])

  function commit() {
    if (cancelled.current) {
      cancelled.current = false
      setDraft(value)
      return
    }
    const name = draft.trim()
    if (name && name !== value) {
      const error = useKMapStore.getState().setVariableName(index, name)
      if (!error) return
      useToastStore.getState().showToast(error)
    }
    setDraft(value)
  }

  return (
    <input
      aria-label={`Variable ${index + 1} name`}
      value={draft}
      maxLength={2}
      onChange={(event) => setDraft(event.target.value.toUpperCase())}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Escape') cancelled.current = true
        if (event.key === 'Enter' || event.key === 'Escape') event.currentTarget.blur()
      }}
      className="kmap-input w-8 px-0 text-center font-bold"
    />
  )
}

export default function KMapControls({ projectId }: { projectId?: string | undefined }) {
  const { variables, variableNames, cellValues, setVariables, reset, loadFromSOP } = useKMapStore()
  const [sopInput, setSopInput] = useState('')
  const [sopError, setSopError] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)
  const hasValues = cellValues.some((value) => value !== 0)

  async function exportPng() {
    const target = document.getElementById('kmap-export-area')
    if (!target || exporting) return

    setExporting(true)
    const snapshot = target.cloneNode(true) as HTMLElement
    snapshot.removeAttribute('id')
    snapshot.classList.add('kmap-export-layout')
    const host = document.createElement('div')
    host.className = 'kmap-export-host'
    host.setAttribute('aria-hidden', 'true')
    host.append(snapshot)
    target.parentElement?.append(host)

    try {
      const dataUrl = await toPng(snapshot, {
        backgroundColor: getComputedStyle(target).backgroundColor,
        pixelRatio: 2,
        filter: (node) => !(node instanceof HTMLElement && node.hasAttribute('data-kmap-export-ignore')),
      })
      const link = document.createElement('a')
      link.href = dataUrl
      link.download = projectId ? `klyro-kmap-${projectId}.png` : 'klyro-kmap.png'
      link.click()
    } catch {
      useToastStore.getState().showToast('Could not export the K-Map as PNG.')
    } finally {
      host.remove()
      setExporting(false)
    }
  }

  return (
    <div className="shrink-0 border-b border-border-theme bg-surface px-3 py-2.5 sm:px-5">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
        <div className="kmap-control-group" role="group" aria-label="Number of variables">
          <span className="kmap-control-label">Variables</span>
          <div className="flex gap-1">
            {variableCounts.map((count) => (
              <button type="button" key={count} aria-pressed={variables === count}
                className="kmap-button min-w-8 justify-center font-mono"
                onClick={() => {
                  if (count !== variables && (!hasValues || window.confirm('Changing the variable count clears the current map. Continue?'))) {
                    setVariables(count)
                    setSopError(null)
                  }
                }}>
                {count}
              </button>
            ))}
          </div>
        </div>

        <div className="kmap-control-group" role="group" aria-label="Variable names">
          <span className="kmap-control-label">Names</span>
          <div className="flex gap-1">
            {variableNames.slice(0, variables).map((name, index) => (
              <VarNameInput key={index} value={name} index={index} />
            ))}
          </div>
        </div>

        <form className="kmap-control-group max-w-full" onSubmit={(event) => {
          event.preventDefault()
          if (!sopInput.trim()) return
          const error = loadFromSOP(sopInput.trim())
          setSopError(error)
          if (!error) setSopInput('')
        }}>
          <label className="kmap-control-label" htmlFor="kmap-sop-input">Load SOP</label>
          <input
            id="kmap-sop-input"
            value={sopInput}
            onChange={(event) => { setSopInput(event.target.value); setSopError(null) }}
            placeholder="e.g. A'B + BC'"
            aria-invalid={Boolean(sopError)}
            aria-describedby={sopError ? 'kmap-sop-error' : undefined}
            className="kmap-input w-36 min-w-0 flex-auto px-2"
          />
          <button type="submit" disabled={!sopInput.trim()} className="kmap-button" aria-label="Apply SOP expression" title="Apply SOP expression">
            <ArrowDownToLine size={14} aria-hidden="true" />
          </button>
        </form>

        <div className="kmap-control-group" role="group" aria-label="Quick fill">
          <span className="kmap-control-label">Quick fill</span>
          <div className="flex gap-1">
            {fillActions.map(({ label, title, run }) => (
              <button key={label} type="button" title={title} className="kmap-button font-mono" onClick={run}>{label}</button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:ml-auto">
          <button type="button" disabled={exporting} className="kmap-button" onClick={exportPng}>
            <Download size={14} aria-hidden="true" /> {exporting ? 'Exporting…' : 'Export PNG'}
          </button>
          <button type="button" disabled={!hasValues} className="kmap-button" onClick={() => {
            if (window.confirm('Reset all map values to 0?')) reset()
          }}>
            <RotateCcw size={14} aria-hidden="true" /> Reset
          </button>
        </div>
      </div>
      {sopError && <p id="kmap-sop-error" role="alert" className="mt-2 text-xs text-[var(--kmap-error)]">{sopError}</p>}
    </div>
  )
}
