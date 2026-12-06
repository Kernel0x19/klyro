'use client'
import React, { useMemo, useState, useCallback, useEffect, useRef } from 'react'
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
  useReactFlow,
  useStore,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useFSMStore } from '@/stores/useFSMStore'
import StateNode from './StateNode'
import TransitionEdge from './TransitionEdge'
import EditStateModal from './EditStateModal'
import EditTransitionModal from './EditTransitionModal'
import { transitionGeometry } from '@/lib/fsm/fsmLayout'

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

function DiagramViewport({ nodes }: { nodes: Node[] }) {
  const { fitBounds } = useReactFlow()
  const width = useStore((store) => store.width)
  const height = useStore((store) => store.height)
  const revision = useFSMStore((store) => store.layoutRevision)
  const previous = useRef('')
  useEffect(() => {
    const key = `${revision}:${width}:${height}`
    if (!width || !height || !nodes.length || previous.current === key) return
    previous.current = key
    const x = Math.min(...nodes.map((node) => node.position.x)) - 40
    const y = Math.min(...nodes.map((node) => node.position.y)) - 54
    const right = Math.max(...nodes.map((node) => node.position.x + 96)) + 40
    const bottom = Math.max(...nodes.map((node) => node.position.y + 96)) + 40
    void fitBounds({ x, y, width: right - x, height: bottom - y }, { padding: 0.1 })
  }, [fitBounds, height, nodes, revision, width])
  return null
}

export default function FSMDiagramCanvas({ showLabel }: { showLabel: boolean }) {
  const states = useFSMStore((s) => s.states)
  const transitions = useFSMStore((s) => s.transitions)
  const encodings = useFSMStore((s) => s.encodings)
  const moveState = useFSMStore((s) => s.moveState)
  const removeElements = useFSMStore((s) => s.removeElements)

  const [editStateId, setEditStateId] = useState<string | null>(null)
  const [draft, setDraft] = useState<{ fromState: string; toState: string } | null>(null)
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
    const center = states.reduce((point, state) => ({
      x: point.x + (state.x + 48) / states.length,
      y: point.y + (state.y + 48) / states.length,
    }), { x: 0, y: 0 })
    const stateMap = new Map(states.map((state) => [state.id, state]))
    const byPair = new Map<string, string[]>()
    for (const transition of transitions) {
      const key = JSON.stringify([transition.fromState, transition.toState])
      const group = byPair.get(key) ?? []
      group.push(transition.id)
      byPair.set(key, group)
    }
    return transitions.flatMap((transition): Edge[] => {
      const { id, fromState, toState, condition, mealyOutputs } = transition
      const from = stateMap.get(fromState)
      const to = stateMap.get(toState)
      if (!from || !to) return []
      const group = byPair.get(JSON.stringify([fromState, toState])) ?? []
      const index = group.indexOf(id)
      const loop = fromState === toState
      const reverse = byPair.has(JSON.stringify([toState, fromState]))
      const lane = loop ? index : reverse ? 36 + 46 * index : (index - (group.length - 1) / 2) * 48
      return [{
        id, source: fromState, target: toState, sourceHandle: 'right', targetHandle: 'left-in',
        type: 'transitionEdge', selected: selectedTransitions.has(id),
        markerEnd: { type: MarkerType.ArrowClosed, color: '#4F6EF7', width: 14, height: 14 },
        data: { condition, mealyOutputs, geometry: transitionGeometry(from, to, center, lane, loop), onEdit: setEditTransitionId },
      }]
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

  const onConnect = useCallback(({ source, target }: Connection) => {
    if (source && target) setDraft({ fromState: source, toState: target })
  }, [])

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
        minZoom={0.2}
        maxZoom={2.5}
        deleteKeyCode={['Backspace', 'Delete']}
        proOptions={{ hideAttribution: true }}
      >
        <DiagramViewport nodes={nodes} />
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
      {(editTransitionId || draft) && (
        <EditTransitionModal
          transitionId={editTransitionId}
          draft={draft}
          onClose={() => { setDraft(null); setEditTransitionId(null) }}
        />
      )}
    </div>
  )
}
