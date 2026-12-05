import { create } from 'zustand'
import { temporal } from 'zundo'
import type { Edge } from '@xyflow/react'
import type { SignalState } from '@/lib/simulationEngine'

interface EditorEdgesState {
  edges: Edge[]
  setEdges: (edges: Edge[]) => void
  edgeSignals: Record<string, SignalState>
  setEdgeSignals: (edgeSignals: Record<string, SignalState>) => void
  hoveredEdgeId: string | null
  setHoveredEdgeId: (id: string | null) => void
}

export const useEditorEdgesStore = create<EditorEdgesState>()(
  temporal(
    (set) => ({
      edges: [],
      setEdges: (edges) => set({ edges }),
      edgeSignals: {},
      setEdgeSignals: (edgeSignals) => set({ edgeSignals }),
      hoveredEdgeId: null,
      setHoveredEdgeId: (hoveredEdgeId) => set({ hoveredEdgeId }),
    }),
    {
      partialize: (state) => ({ edges: state.edges }),
      equality: (past, current) => past.edges === current.edges,
    }
  )
)
