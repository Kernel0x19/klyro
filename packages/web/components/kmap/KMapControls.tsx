'use client'
import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import { useKMapStore } from '@/stores/useKMapStore'
import { useToastStore } from '@/stores/useToastStore'
import { RotateCcw, ArrowDownToLine, Download } from 'lucide-react'
import { toPng } from 'html-to-image'
import type { VarCount } from '@/stores/useKMapStore'

// ── Per-input draft state ──────────────────────────────────────────────────────
// The store snaps empty values back to defaults immediately, so we keep a
// local draft and only push to the store on blur / Enter.
interface VarNameInputProps {
  storeValue: string   // current value in the store
  index: number
  onCommit: (index: number, value: string) => string | null
}

function VarNameInput({ storeValue, index, onCommit }: VarNameInputProps) {
  const [draft, setDraft] = useState(storeValue)

  // Sync draft when store value changes from the outside (e.g. reset, variable count change)
  useEffect(() => {
    setDraft(storeValue)
  }, [storeValue])

  function commit() {
    const trimmed = draft.trim().slice(0, 2)
    if (trimmed) {
      const error = onCommit(index, trimmed)
      if (error) {
        setDraft(storeValue)
        useToastStore.getState().showToast(error)
      }
    } else {
      // If cleared entirely, revert to store value
      setDraft(storeValue)
    }
  }

  return (
    <input
      value={draft}
      maxLength={2}
      onChange={(e) => setDraft(e.target.value.toUpperCase())}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') { e.currentTarget.blur() }
        if (e.key === 'Escape') { setDraft(storeValue); e.currentTarget.blur() }
      }}
      className="w-9 h-7 text-center text-sm font-mono font-bold bg-surface border border-border-theme rounded focus:border-[#4F6EF7] outline-none text-text-primary transition-colors"
    />
  )
}

// ── Main controls bar ──────────────────────────────────────────────────────────
interface KMapControlsProps {
  projectId?: string | undefined
}

export default function KMapControls({ projectId }: KMapControlsProps = {}) {
  const params = useParams()
  const effectiveProjectId = projectId || (params?.projectId as string | undefined)
  const {
    variables,
    setVariables,
    variableNames,
    setVariableName,
    reset,
    loadFromSOP,
    fillAll,
    invertCells,
  } = useKMapStore()
  const [sopInput, setSopInput] = useState('')

  function handleLoadSOP() {
    if (!sopInput.trim()) return
    const error = loadFromSOP(sopInput.trim())
    if (error) {
      useToastStore.getState().showToast(error)
      return
    }
    setSopInput('')
  }

  async function handleExportKMap() {
    const target = document.querySelector('#kmap-export-area') as HTMLElement | null
    if (!target) return
    const isDark = document.documentElement.getAttribute('data-theme') !== 'light'
    const bgColor = isDark ? '#000000' : '#ffffff'
    try {
      const dataUrl = await toPng(target, {
        backgroundColor: bgColor,
        pixelRatio: 2,
      })
      const a = document.createElement('a')
      a.href = dataUrl
      a.download = effectiveProjectId ? `klyro-kmap-${effectiveProjectId}.png` : 'klyro-kmap.png'
      a.click()
    } catch (err) {
      console.error('K-Map PNG export failed:', err)
    }
  }

  return (
    <div className="flex items-center gap-4 px-4 py-2.5 border-b border-border-theme shrink-0 bg-surface flex-wrap">
      {/* Variable count selector */}
      <div className="flex items-center gap-2">
        <span className="text-xs font-semibold text-text-secondary uppercase tracking-wide">Variables</span>
        <div className="flex gap-1">
          {([2, 3, 4, 5] as VarCount[]).map((n) => (
            <button
              key={n}
              onClick={() => setVariables(n)}
              className={`w-8 h-7 rounded text-sm font-bold transition-colors cursor-pointer ${
                variables === n
                  ? 'bg-[#4F6EF7] text-white'
                  : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700 hover:text-white'
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      <div className="w-px h-5 bg-border-theme" />

      {/* Variable name inputs */}
      <div className="flex items-center gap-2">
        <span className="text-xs font-semibold text-text-secondary uppercase tracking-wide">Names</span>
        <div className="flex gap-1.5">
          {variableNames.slice(0, variables).map((name, i) => (
            <VarNameInput
              key={i}
              storeValue={name}
              index={i}
              onCommit={setVariableName}
            />
          ))}
        </div>
      </div>

      <div className="w-px h-5 bg-border-theme" />

      {/* SOP → K-Map reverse sync */}
      <div className="flex items-center gap-1.5">
        <span className="text-xs font-semibold text-text-secondary uppercase tracking-wide shrink-0">Load SOP</span>
        <input
          value={sopInput}
          onChange={(e) => setSopInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleLoadSOP()}
          placeholder="e.g. A'B + BC'"
          className="h-7 px-2 text-xs font-mono bg-surface border border-border-theme rounded focus:border-[#4F6EF7] outline-none text-text-primary w-36 transition-colors placeholder:text-neutral-500"
        />
        <button
          onClick={handleLoadSOP}
          title="Fill K-Map from SOP"
          className="h-7 px-2 flex items-center gap-1 text-xs text-neutral-400 hover:text-[#4F6EF7] border border-border-theme rounded hover:border-[#4F6EF7] transition-colors cursor-pointer"
        >
          <ArrowDownToLine size={12} />
        </button>
      </div>

      <div className="w-px h-5 bg-border-theme" />

      {/* Quick Fill actions */}
      <div className="flex items-center gap-1.5">
        <span className="text-xs font-semibold text-text-secondary uppercase tracking-wide shrink-0">Quick Fill</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => fillAll(0)}
            title="Set all cells to 0"
            className="h-7 px-2 text-xs font-mono font-bold bg-neutral-800 text-neutral-300 hover:bg-neutral-700 hover:text-white rounded transition-colors cursor-pointer"
          >
            All 0
          </button>
          <button
            type="button"
            onClick={() => fillAll(1)}
            title="Set all cells to 1"
            className="h-7 px-2 text-xs font-mono font-bold bg-neutral-800 text-neutral-300 hover:bg-neutral-700 hover:text-white rounded transition-colors cursor-pointer"
          >
            All 1
          </button>
          <button
            type="button"
            onClick={invertCells}
            title="Invert all cells (0 ↔ 1)"
            className="h-7 px-2 text-xs font-mono font-bold bg-neutral-800 text-neutral-300 hover:bg-neutral-700 hover:text-white rounded transition-colors cursor-pointer"
          >
            Invert
          </button>
        </div>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <button
          onClick={handleExportKMap}
          title="Export K-Map as PNG"
          className="flex items-center gap-1.5 text-xs text-neutral-400 hover:text-text-primary transition-colors px-2.5 py-1.5 rounded hover:bg-neutral-800 cursor-pointer"
        >
          <Download size={12} />
          Export PNG
        </button>
        <button
          onClick={reset}
          title="Reset K-Map"
          className="flex items-center gap-1.5 text-xs text-neutral-400 hover:text-red-400 transition-colors px-2.5 py-1.5 rounded hover:bg-red-400/10 cursor-pointer"
        >
          <RotateCcw size={12} />
          Reset
        </button>
      </div>
    </div>
  )
}
