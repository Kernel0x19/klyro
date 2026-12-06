'use client'
import React from 'react'
import { Handle, Position } from '@xyflow/react'

interface ASMDecisionNodeData {
  condition: string
}

export default function ASMDecisionNode({ data }: { data: ASMDecisionNodeData }) {
  return (
    <div className="relative flex items-center justify-center h-full w-full select-none font-mono">
      {/* SVG Diamond */}
      <svg viewBox="0 0 130 62" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible pointer-events-none">
        <polygon
          points="65,2 128,31 65,60 2,31"
          className="fill-surface stroke-amber-500 stroke-2 drop-shadow-md"
        />
      </svg>

      {/* Condition Variable Text inside Diamond */}
      <div title={data.condition} className="relative z-10 max-w-[74%] truncate px-1 text-center text-sm font-bold text-amber-800 dark:text-amber-300">
        {data.condition}
      </div>

      {/* Connection points: Always visible, non-editable */}
      <Handle
        type="target"
        position={Position.Top}
        id="top"
        isConnectable={false}
        className="!w-2.5 !h-2.5 !bg-amber-500 !border !border-surface shadow-sm cursor-default"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="bottom"
        isConnectable={false}
        className="!w-2.5 !h-2.5 !bg-amber-500 !border !border-surface shadow-sm cursor-default"
      />
      <Handle
        type="source"
        position={Position.Right}
        id="right"
        isConnectable={false}
        className="!w-2.5 !h-2.5 !bg-green-500 !border !border-surface shadow-sm cursor-default"
      />
      <Handle
        type="source"
        position={Position.Left}
        id="left"
        isConnectable={false}
        className="!w-2.5 !h-2.5 !bg-red-500 !border !border-surface shadow-sm cursor-default"
      />
    </div>
  )
}
