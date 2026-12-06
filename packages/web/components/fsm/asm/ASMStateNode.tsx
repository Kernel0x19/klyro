'use client'
import React from 'react'
import { Handle, Position } from '@xyflow/react'

interface ASMStateNodeData {
  name: string
  code?: string
  outputs?: Record<string, 0 | 1>
}

export default function ASMStateNode({ data }: { data: ASMStateNodeData }) {
  const outputList = data.outputs ? Object.entries(data.outputs) : []

  return (
    <div className="relative h-full w-full border-2 border-[#4F6EF7] bg-surface rounded-sm shadow-md font-mono select-none">
      <div className={`flex items-center justify-between gap-2 bg-[#4F6EF7]/15 px-2.5 text-sm font-bold text-text-primary ${outputList.length ? 'border-b border-border-theme py-1' : 'h-full'}`}>
        <span title={data.name} className="truncate">{data.name}</span>
        {data.code && <span className="shrink-0 text-[var(--fsm-chart-label)]">[{data.code}]</span>}
      </div>
      {outputList.length > 0 && (
        <div className="flex flex-wrap justify-center gap-x-2 px-2 py-1 text-xs">
          {outputList.map(([name, value]) => (
            <span key={name} className={value === 1 ? 'font-bold text-green-700 dark:text-green-300' : 'text-text-secondary'}>
              {name}={value}
            </span>
          ))}
        </div>
      )}

      {/* Connection points: Always visible, non-editable */}
      <Handle
        type="target"
        position={Position.Top}
        id="top"
        isConnectable={false}
        className="!w-2.5 !h-2.5 !bg-[#4F6EF7] !border !border-surface shadow-sm cursor-default"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="bottom"
        isConnectable={false}
        className="!w-2.5 !h-2.5 !bg-[#4F6EF7] !border !border-surface shadow-sm cursor-default"
      />
      <Handle
        type="target"
        position={Position.Left}
        id="left"
        style={{ top: '32%' }}
        isConnectable={false}
        className="!w-2 !h-2 !bg-label"
      />
      <Handle
        type="source"
        position={Position.Left}
        id="left-out"
        style={{ top: '72%' }}
        isConnectable={false}
        className="!w-2 !h-2 !bg-label"
      />
      <Handle
        type="target"
        position={Position.Right}
        id="right"
        style={{ top: '32%' }}
        isConnectable={false}
        className="!w-2.5 !h-2.5 !bg-[#4F6EF7] !border !border-surface shadow-sm cursor-default"
      />
      <Handle
        type="source"
        position={Position.Right}
        id="right-out"
        style={{ top: '72%' }}
        isConnectable={false}
        className="!w-2 !h-2 !bg-label"
      />
    </div>
  )
}
