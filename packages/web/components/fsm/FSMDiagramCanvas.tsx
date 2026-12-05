'use client'
import React, { useMemo, useState, useCallback } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  type Node,
  type Edge,
  type Connection,
  type NodeChange,
  type EdgeChange,
  type OnDelete,
  MarkerType,
  ConnectionMode,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useFSMStore } from '@/stores/useFSMStore'
import StateNode from './StateNode'
import TransitionEdge from './TransitionEdge'
import EditStateModal from './EditStateModal'
import EditTransitionModal from './EditTransitionModal'
import { getOptimalEdgeRouting } from '@/lib/fsm/fsmLayout'

function updateSelection(previous: Set<string>, changes: (NodeChange | EdgeChange)[]) {
  const selectionChanges = changes.filter((change) => change.type === 'select' || change.type === 'remove')
  if (!selectionChanges.length) return previous
  const next = new Set(previous)
  for (const change of selectionChanges) {
    if (change.type === 'select' && change.selected) next.add(change.id)
    else next.delete(change.id)
  }
  return next
}

export default function FSMDiagramCanvas({ showLabel }: { showLabel: boolean }) {
  const states = useFSMStore((s) => s.states)
  const transitions = useFSMStore((s) => s.transitions)
  const encodings = useFSMStore((s) => s.encodings)
  const moveState = useFSMStore((s) => s.moveState)
  const removeElements = useFSMStore((s) => s.removeElements)
  const addTransition = useFSMStore((s) => s.addTransition)

  const [editStateId, setEditStateId] = useState<string | null>(null)
  const [editTransitionId, setEditTransitionId] = useState<string | null>(null)
  const [selectedStates, setSelectedStates] = useState(() => new Set<string>())
  const [selectedTransitions, setSelectedTransitions] = useState(() => new Set<string>())

  const nodeTypes = useMemo(() => ({ stateNode: StateNode }), [])
  const edgeTypes = useMemo(() => ({ transitionEdge: TransitionEdge }), [])

  // Map FSM states to ReactFlow nodes
  const nodes: Node[] = useMemo(() => {
    return states.map((s) => ({
      id: s.id,
      type: 'stateNode',
      selected: selectedStates.has(s.id),
      position: { x: s.x, y: s.y },
      width: 96,
      height: 96,
      data: {
        id: s.id,
        name: s.name,
        isInitial: s.isInitial,
        code: encodings[s.id],
        mooreOutputs: s.mooreOutputs,
        onEdit: (id: string) => setEditStateId(id),
      },
    }))
  }, [states, encodings, selectedStates])

  // Map FSM transitions to ReactFlow edges with symmetrical arc calculation
  const edges: Edge[] = useMemo(() => {
    let cx = 380
    let cy = 260
    if (states.length > 0) {
      cx = states.reduce((acc, s) => acc + s.x + 48, 0) / states.length
      cy = states.reduce((acc, s) => acc + s.y + 48, 0) / states.length
    }

    const stateMap = new Map(states.map((s) => [s.id, s]))

    return transitions.map((t) => {
      const fromS = stateMap.get(t.fromState)
      const toS = stateMap.get(t.toState)

      if (!fromS || !toS) {
        return {
          id: t.id,
          source: t.fromState,
          target: t.toState,
          type: 'transitionEdge',
          selected: selectedTransitions.has(t.id),
          data: {
            condition: t.condition,
            mealyOutputs: t.mealyOutputs,
            onEdit: (id: string) => setEditTransitionId(id),
          },
        }
      }

      const hasMutual = transitions.some(
        (other) =>
          other.id !== t.id &&
          ((other.fromState === t.toState && other.toState === t.fromState) ||
            (other.fromState === t.fromState && other.toState === t.toState))
      )

      const routing = getOptimalEdgeRouting(fromS, toS, hasMutual, cx, cy)

      return {
        id: t.id,
        source: t.fromState,
        target: t.toState,
        sourceHandle: routing.sourceHandle,
        targetHandle: routing.targetHandle,
        type: 'transitionEdge',
        selected: selectedTransitions.has(t.id),
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: '#4F6EF7',
          width: 14,
          height: 14,
        },
        data: {
          condition: t.condition,
          mealyOutputs: t.mealyOutputs,
          curveOffset: routing.curveOffset,
          isSelfLoop: routing.isSelfLoop,
          loopDirection: routing.loopDirection,
          onEdit: (id: string) => setEditTransitionId(id),
        },
      }
    })
  }, [transitions, states, selectedTransitions])

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => {
      setSelectedStates((previous) => updateSelection(previous, changes))
      changes.forEach((change) => {
        if (change.type === 'position' && change.position) {
          moveState(change.id, change.position)
        }
      })
    },
    [moveState]
  )

  const onEdgesChange = useCallback((changes: EdgeChange[]) => {
    setSelectedTransitions((previous) => updateSelection(previous, changes))
  }, [])

  const onConnect = useCallback(
    (params: Connection) => {
      if (params.source && params.target) {
        addTransition(params.source, params.target, '1', {})
      }
    },
    [addTransition]
  )

  const onDelete = useCallback<OnDelete>(({ nodes, edges }) => {
    removeElements(nodes.map((node) => node.id), edges.map((edge) => edge.id))
  }, [removeElements])

  return (
    <div id="fsm-diagram-canvas" className="relative h-full w-full bg-bg">
      {showLabel && <div className="absolute left-4 top-3 z-10 rounded border border-border-theme bg-surface px-2 py-1 text-xs text-text-secondary">State Diagram</div>}
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        connectionMode={ConnectionMode.Loose}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onDelete={onDelete}
        fitView
        fitViewOptions={{ padding: 0.3 }}
        minZoom={0.2}
        maxZoom={2.5}
        deleteKeyCode={['Backspace', 'Delete']}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="var(--grid-line)" gap={20} size={1} />
        <Controls className="!bg-surface !border-border-theme !rounded !shadow-md" />
        {states.length > 1 && (
          <MiniMap nodeColor="var(--accent)" maskColor="color-mix(in srgb, var(--surface-elevated) 65%, transparent)"
            maskStrokeColor="var(--border)" maskStrokeWidth={2}
            className="!bg-surface !border-border-theme !rounded !shadow-md" />
        )}
      </ReactFlow>

      {/* Edit State Modal */}
      {editStateId && (
        <EditStateModal
          stateId={editStateId}
          onClose={() => setEditStateId(null)}
        />
      )}

      {/* Edit Transition Modal */}
      {editTransitionId && (
        <EditTransitionModal
          transitionId={editTransitionId}
          onClose={() => setEditTransitionId(null)}
        />
      )}
    </div>
  )
}
