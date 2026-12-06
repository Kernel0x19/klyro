'use client'
import React, { useEffect, useMemo } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  type Node,
  type Edge,
  MarkerType,
  BaseEdge,
  getSmoothStepPath,
  useReactFlow,
  useStore,
  type EdgeProps,
  Position,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useFSMStore } from '@/stores/useFSMStore'
import { asmBlockSize, generateASMChart } from '@/lib/fsm/asmGenerator'
import ASMStateNode from './asm/ASMStateNode'
import ASMDecisionNode from './asm/ASMDecisionNode'
import ASMCondOutputNode from './asm/ASMCondOutputNode'

type ASMFlowEdge = Edge<{ laneX?: number }>
const asmEdgeTypes = { asm: ASMChartEdge }

function ASMChartEdge(props: EdgeProps<ASMFlowEdge>) {
  const { sourceX, sourceY, targetX, targetY } = props
  const lane = props.data?.laneX
  let [path, labelX, labelY] = getSmoothStepPath({ ...props, borderRadius: 8, offset: 16 })
  if (lane !== undefined) {
    let lead = `M ${sourceX} ${sourceY}`
    let leadY = sourceY
    if (props.sourcePosition === Position.Bottom) {
      leadY += 15
      lead += ` V ${leadY}`
    } else if (props.sourcePosition === Position.Right && lane < sourceX) {
      leadY += 44
      lead += ` h 16 V ${leadY}`
    } else if (props.sourcePosition === Position.Left && lane > sourceX) {
      leadY += 44
      lead += ` h -16 V ${leadY}`
    }
    path = `${lead} H ${lane} V ${targetY} H ${targetX}`
    labelX = (sourceX + lane) / 2
    labelY = leadY
  }
  return <BaseEdge
    id={props.id} path={path} labelX={labelX} labelY={labelY}
    {...(props.markerEnd ? { markerEnd: props.markerEnd } : {})}
    {...(props.style ? { style: props.style } : {})}
    {...(props.label ? { label: props.label } : {})}
    {...(props.labelStyle ? { labelStyle: props.labelStyle } : {})}
    {...(props.labelBgStyle ? { labelBgStyle: props.labelBgStyle } : {})}
    {...(props.labelBgPadding ? { labelBgPadding: props.labelBgPadding } : {})}
  />
}

function ASMViewport({ nodes, lanes }: { nodes: Node[]; lanes: number[] }) {
  const { setViewport } = useReactFlow()
  const width = useStore((store) => store.width)
  const height = useStore((store) => store.height)

  useEffect(() => {
    if (!width || !height || !nodes.length) return
    const left = Math.min(...lanes, ...nodes.map((node) => node.position.x))
    const right = Math.max(...lanes, ...nodes.map((node) => node.position.x + (node.width ?? 0)))
    const top = Math.min(...nodes.map((node) => node.position.y))
    const bottom = Math.max(...nodes.map((node) => node.position.y + (node.height ?? 0)))
    const zoom = Math.max(0.78, Math.min(1.35, (width - 42) / (right - left), (height - 64) / (bottom - top)))
    void setViewport({
      zoom, x: (width - (right + left) * zoom) / 2,
      y: Math.max(43 - top * zoom, (height - (bottom + top) * zoom) / 2),
    })
  }, [height, lanes, nodes, setViewport, width])
  return null
}

export default function ASMChartCanvas() {
  const states = useFSMStore((s) => s.states)
  const transitions = useFSMStore((s) => s.transitions)
  const inputs = useFSMStore((s) => s.inputs)
  const outputs = useFSMStore((s) => s.outputs)
  const machineType = useFSMStore((s) => s.machineType)
  const encodings = useFSMStore((s) => s.encodings)

  const nodeTypes = useMemo(
    () => ({
      asmState: ASMStateNode,
      asmDecision: ASMDecisionNode,
      asmCondOutput: ASMCondOutputNode,
    }),
    []
  )

  const { blocks, edges: rawEdges } = useMemo(() => {
    return generateASMChart(
      states,
      transitions,
      inputs,
      outputs,
      machineType,
      encodings
    )
  }, [states, transitions, inputs, outputs, machineType, encodings])

  const nodes: Node[] = useMemo(() => {
    return blocks.map((b) => {
      const type =
        b.type === 'state'
          ? 'asmState'
          : b.type === 'decision'
            ? 'asmDecision'
            : 'asmCondOutput'

      return {
        id: b.id,
        type,
        position: { x: b.x, y: b.y },
        ...asmBlockSize[b.type],
        data: {
          name: b.name,
          code: b.code,
          outputs: b.outputs,
          condition: b.conditionVar ?? b.name,
        },
      }
    })
  }, [blocks])

  const edges: ASMFlowEdge[] = useMemo(() => {
    return rawEdges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      ...(e.sourceHandle ? { sourceHandle: e.sourceHandle } : {}),
      ...(e.targetHandle ? { targetHandle: e.targetHandle } : {}),
      type: 'asm',
      ...(e.laneX === undefined ? {} : { data: { laneX: e.laneX } }),
      ...(e.label ? { label: e.label } : {}),
      labelStyle: { fill: 'var(--fsm-chart-label)', fontSize: 11, fontWeight: 700, fontFamily: 'monospace' },
      labelBgStyle: { fill: 'var(--fsm-chart-label-bg)', stroke: 'var(--accent)', strokeWidth: 1, rx: 4, ry: 4 },
      labelBgPadding: [6, 3] as [number, number],
      style: { stroke: '#4F6EF7', strokeWidth: 2 },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: '#4F6EF7',
        width: 14,
        height: 14,
      },
    }))
  }, [rawEdges])

  const lanes = useMemo(() => rawEdges.flatMap((edge) => edge.laneX === undefined ? [] : [edge.laneX]), [rawEdges])

  return (
    <div id="fsm-asm-canvas" className="relative w-full h-full bg-bg">
      <div className="absolute top-3 left-4 z-10 px-2.5 py-1 rounded bg-surface/90 border border-border-theme backdrop-blur-xs text-[11px] font-mono text-text-secondary select-none">
        ASM Chart
      </div>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={asmEdgeTypes}
        minZoom={0.2}
        maxZoom={2.5}
        nodesDraggable={false}
        nodesConnectable={false}
        edgesReconnectable={false}
        edgesFocusable={false}
        elementsSelectable={false}
        deleteKeyCode={null}
        proOptions={{ hideAttribution: true }}
      >
        <ASMViewport nodes={nodes} lanes={lanes} />
        <Background color="var(--grid-line)" gap={20} size={1} />
        <Controls showInteractive={false} className="!bg-surface !border-border-theme !rounded !shadow-md" />
      </ReactFlow>
    </div>
  )
}
