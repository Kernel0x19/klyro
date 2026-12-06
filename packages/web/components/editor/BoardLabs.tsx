'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createProjectWithBoardState } from '@/lib/circuitService'
import { deserializeBoardState } from '@/lib/boardStateSerializer'
import { makeSequentialLab, sequentialLabs, type SequentialLabId } from '@/lib/board/sequentialLabs'
import { useBoardStore } from '@/stores/useBoardStore'
import { useEditorEdgesStore } from '@/stores/useEditorEdgesStore'

export default function BoardLabs({ userId, lab }: { userId?: string | undefined; lab?: SequentialLabId | undefined }) {
  const router = useRouter()
  const [selection, setSelection] = useState<SequentialLabId>('d')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function open() {
    setError('')
    setLoading(true)
    try {
      const result = await createProjectWithBoardState(userId, sequentialLabs[selection].label, makeSequentialLab(selection))
      if (result.error) setError(result.error)
      else router.push(`/editor/${result.projectId}?lab=${selection}`)
    } catch {
      setError('Could not open the lab.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <details open={lab ? true : undefined} className="shrink-0 border-y border-border-theme bg-surface px-4 py-1.5 text-sm">
      <summary className="cursor-pointer font-semibold">Sequential labs{lab ? ` · ${sequentialLabs[lab].label}` : ''}</summary>
      <div className="flex flex-wrap items-center gap-3 py-2">
        <select aria-label="Sequential lab" value={selection} onChange={(event) => setSelection(event.target.value as SequentialLabId)}
          className="rounded border border-border-theme bg-bg px-2 py-1">
          {Object.entries(sequentialLabs).map(([id, { label }]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <button type="button" onClick={open} disabled={loading} className="rounded bg-label px-2.5 py-1 text-xs font-semibold text-white">
          {loading ? 'Opening…' : 'Open in new project'}
        </button>
        {lab && <>
          <button type="button" className="rounded border border-border-theme px-2.5 py-1 text-xs"
            onClick={() => useBoardStore.getState().generatePulse()}>Pulse clock</button>
          <button type="button" className="rounded border border-border-theme px-2.5 py-1 text-xs" onClick={() => {
            if (!window.confirm('Restore the lab circuit and reset its waveform?')) return
            const { edges, ...board } = deserializeBoardState(makeSequentialLab(lab))
            useBoardStore.getState().resetBoard()
            useBoardStore.getState().loadBoardState(board)
            useEditorEdgesStore.getState().setEdges(edges)
          }}>Reset lab</button>
          <p className="w-full text-xs text-text-secondary">{sequentialLabs[lab].guide}</p>
        </>}
        {error && <p role="alert" className="text-sm text-red-500">{error}</p>}
      </div>
    </details>
  )
}
