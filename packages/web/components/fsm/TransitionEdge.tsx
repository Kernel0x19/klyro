'use client'
import React from 'react'
import {
  BaseEdge,
  EdgeLabelRenderer,
  type EdgeProps,
} from '@xyflow/react'
import { useFSMStore } from '@/stores/useFSMStore'

interface TransitionEdgeData {
  condition?: string
  mealyOutputs?: Record<string, 0 | 1>
  geometry?: { path: string; label: { x: number; y: number } }
  onEdit?: (id: string) => void
}

export default function TransitionEdge({
  id,
  style = {},
  markerEnd,
  data,
}: EdgeProps) {
  const machineType = useFSMStore((s) => s.machineType)

  const edgeData = data as TransitionEdgeData | undefined
  const condition = edgeData?.condition ?? '1'
  const mealyOutputs = edgeData?.mealyOutputs ?? {}
  const geometry = edgeData?.geometry
  if (!geometry) return null
  const { path, label } = geometry

  // Format label string
  let labelText = condition || '1'
  if (machineType === 'mealy' && Object.keys(mealyOutputs).length > 0) {
    const outs = Object.entries(mealyOutputs)
      .map(([k, v]) => `${k}=${v}`)
      .join(',')
    labelText = `${labelText} / ${outs}`
  }

  return (
    <>
      <BaseEdge
        path={path}
        {...(markerEnd ? { markerEnd } : {})}
        style={{
          stroke: '#4F6EF7',
          strokeWidth: 2,
          ...style,
        }}
      />
      <EdgeLabelRenderer>
        <div
          style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${label.x}px,${label.y}px)`,
            pointerEvents: 'all',
          }}
          onDoubleClick={() => edgeData?.onEdit?.(id)}
          className="fsm-transition-label nodrag nopan px-2 py-0.5 rounded text-[11px] font-mono font-bold border border-label/60 hover:border-label cursor-pointer shadow-md select-none"
        >
          {labelText}
        </div>
      </EdgeLabelRenderer>
    </>
  )
}
