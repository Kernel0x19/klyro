'use client'

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useBoardStore } from '@/stores/useBoardStore'
import { useEditorEdgesStore } from '@/stores/useEditorEdgesStore'
import { useKMapStore } from '@/stores/useKMapStore'
import { useFSMStore } from '@/stores/useFSMStore'
import { loadProjectState, saveProjectChanges } from '@/lib/circuitService'
import { deserializeBoardState, serializeBoardState } from '@/lib/boardStateSerializer'
import {
  applyProjectChanges,
  getProjectSections,
  projectFingerprint,
  readProjectDraft,
  writeProjectDraft,
  PROJECT_SECTIONS,
  type ProjectChanges,
  type ProjectSections,
} from '@/lib/projectState'

const AUTOSAVE_DELAY = 3000

type SaveStatus = { state: 'idle' } | { state: 'saving' } | { state: 'saved'; local?: boolean } | { state: 'error'; message: string; conflict?: boolean | undefined }
const ProjectSaveContext = createContext<{
  isDirty: boolean
  status: SaveStatus
  save: (replace?: boolean) => void
} | null>(null)

export function useProjectSave() {
  const project = useContext(ProjectSaveContext)
  if (!project) throw new Error('Project save controls require ProjectSync.')
  return project
}

function captureWorkspace(): ProjectSections {
  const { icSlots, inputStates, isPowerOn } = useBoardStore.getState()
  const { states, transitions, inputs, outputs, machineType, encoding, inputValues, viewMode } = useFSMStore.getState()
  return {
    board: serializeBoardState(icSlots, useEditorEdgesStore.getState().edges, inputStates, isPowerOn),
    kmap: useKMapStore.getState().toSnapshot(),
    fsm: { states, transitions, inputs, outputs, machineType, encoding, inputValues, viewMode },
  }
}

function loadWorkspace(sections: ReturnType<typeof getProjectSections>) {
  if (sections.board) {
    const { edges, ...board } = deserializeBoardState(sections.board)
    useBoardStore.getState().loadBoardState(board)
    useEditorEdgesStore.getState().setEdges(edges)
  }
  if (sections.kmap) useKMapStore.getState().loadSnapshot(sections.kmap)
  if (sections.fsm) useFSMStore.getState().loadSnapshot(sections.fsm)
}

function watchWorkspace(onChange: () => void) {
  return [
    useBoardStore.subscribe((next, previous) => {
      if (next.icSlots !== previous.icSlots || next.inputStates !== previous.inputStates || next.isPowerOn !== previous.isPowerOn) onChange()
    }),
    useEditorEdgesStore.subscribe((next, previous) => { if (next.edges !== previous.edges) onChange() }),
    useKMapStore.subscribe((next, previous) => {
      if (next.cellValues !== previous.cellValues || next.variableNames !== previous.variableNames || next.variables !== previous.variables) onChange()
    }),
    useFSMStore.subscribe((next, previous) => {
      if (next.states !== previous.states || next.transitions !== previous.transitions || next.inputs !== previous.inputs ||
          next.outputs !== previous.outputs || next.machineType !== previous.machineType || next.encoding !== previous.encoding ||
          next.inputValues !== previous.inputValues || next.viewMode !== previous.viewMode) onChange()
    }),
  ]
}

export default function ProjectSync({ projectId, userId, children }: {
  projectId: string
  userId?: string | undefined
  children: ReactNode
}) {
  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [draftAvailable, setDraftAvailable] = useState(false)
  const [offline, setOffline] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [isDirty, setDirty] = useState(false)
  const [status, setStatus] = useState<SaveStatus>({ state: 'idle' })
  const saveRef = useRef<(replace?: boolean) => void>(() => {})

  useEffect(() => {
    if (status.state !== 'saved') return
    const timer = setTimeout(() => setStatus({ state: 'idle' }), 2000)
    return () => clearTimeout(timer)
  }, [status])

  useEffect(() => {
    let stopped = false
    const controller = new AbortController()
    const syncUserId = offline ? undefined : userId
    let timer: ReturnType<typeof setTimeout> | undefined
    let unsubscribe: (() => void)[] = []
    let draftWriteFailed = false
    let pending: ProjectChanges = {}
    let inFlight: ProjectChanges | null = null

    function preventUnsavedExit(event: BeforeUnloadEvent) {
      if (draftWriteFailed && Object.keys(pending).length > 0) event.preventDefault()
    }

    async function initialize() {
      const remote = syncUserId ? await loadProjectState(projectId, syncUserId, controller.signal) : { data: null, error: null }
      if (stopped) return
      const draft = readProjectDraft(projectId, userId)
      setDraftAvailable(Object.keys(draft).length > 0)
      if (remote.error) {
        setLoadError(remote.error)
        return
      }
      const remoteSections = offline
        ? { board: draft.board?.base ?? null, kmap: draft.kmap?.base ?? null, fsm: draft.fsm?.base ?? null }
        : getProjectSections(remote.data)
      const expected = { ...remoteSections }
      for (const name of PROJECT_SECTIONS) {
        const change = draft[name]
        if (!change) continue
        if (projectFingerprint(change.value) === projectFingerprint(remoteSections[name])) delete draft[name]
      }
      if (draft.board) expected.board = draft.board.base
      if (draft.kmap) expected.kmap = draft.kmap.base
      if (draft.fsm) expected.fsm = draft.fsm.base

      useBoardStore.getState().resetBoard()
      useKMapStore.getState().resetProject()
      useFSMStore.getState().reset()
      loadWorkspace(remoteSections)
      let baseline = captureWorkspace()
      loadWorkspace(applyProjectChanges({ board: null, kmap: null, fsm: null }, draft))
      const edgeHistory = useEditorEdgesStore.temporal.getState()
      edgeHistory.clear()
      useEditorEdgesStore.getState().setHoveredEdgeId(null)
      useEditorEdgesStore.getState().setEdgeSignals({})

      const changes = (current: ProjectSections): ProjectChanges => ({
        ...(inFlight?.board || projectFingerprint(current.board) !== projectFingerprint(baseline.board)
          ? { board: { base: expected.board, value: current.board } } : {}),
        ...(inFlight?.kmap || projectFingerprint(current.kmap) !== projectFingerprint(baseline.kmap)
          ? { kmap: { base: expected.kmap, value: current.kmap } } : {}),
        ...(inFlight?.fsm || projectFingerprint(current.fsm) !== projectFingerprint(baseline.fsm)
          ? { fsm: { base: expected.fsm, value: current.fsm } } : {}),
      })

      function updateDraft(schedule: boolean) {
        const next = changes(captureWorkspace())
        const changedSincePrevious = projectFingerprint(next) !== projectFingerprint(pending)
        pending = next
        const hasChanges = Object.keys(next).length > 0
        draftWriteFailed = !writeProjectDraft(projectId, userId, pending) && hasChanges
        setDirty(hasChanges && (Boolean(syncUserId) || draftWriteFailed))
        if (draftWriteFailed) {
          setStatus({
            state: 'error',
            message: syncUserId
              ? 'The browser could not store a recovery draft. Save before leaving this project.'
              : 'The browser could not store your draft. Keep this tab open to preserve your edits.',
          })
        }
        if (!schedule || !changedSincePrevious || !syncUserId) return
        clearTimeout(timer)
        if (hasChanges && !inFlight) timer = setTimeout(() => void save(), AUTOSAVE_DELAY)
      }

      async function save(replace = false) {
        if (inFlight || stopped) return
        clearTimeout(timer)
        updateDraft(false)
        if (!syncUserId) {
          if (!draftWriteFailed) setStatus({ state: 'saved', local: true })
          return
        }
        if (Object.keys(pending).length === 0) {
          setStatus({ state: 'saved' })
          return
        }

        const sending = pending
        inFlight = sending
        setStatus({ state: 'saving' })
        try {
          if (replace) {
            const latest = await loadProjectState(projectId, syncUserId, controller.signal)
            if (stopped) return
            if (latest.error) throw new Error(latest.error)
            const current = getProjectSections(latest.data)
            if (sending.board) sending.board.base = current.board
            if (sending.kmap) sending.kmap.base = current.kmap
            if (sending.fsm) sending.fsm.base = current.fsm
          }
          const result = await saveProjectChanges(projectId, syncUserId, sending)
          if (stopped) return
          if (result.error) {
            setStatus({ state: 'error', message: result.error, conflict: result.conflict })
            return
          }
          if (sending.board) expected.board = sending.board.value
          if (sending.kmap) expected.kmap = sending.kmap.value
          if (sending.fsm) expected.fsm = sending.fsm.value
          baseline = {
            board: sending.board?.value ?? baseline.board,
            kmap: sending.kmap?.value ?? baseline.kmap,
            fsm: sending.fsm?.value ?? baseline.fsm,
          }
          inFlight = null
          const remaining = changes(captureWorkspace())
          updateDraft(false)
          setStatus(Object.keys(remaining).length ? { state: 'idle' } : { state: 'saved' })
          if (Object.keys(remaining).length) timer = setTimeout(() => void save(), AUTOSAVE_DELAY)
        } catch (error) {
          if (!stopped) setStatus({ state: 'error', message: error instanceof Error ? error.message : 'Could not save the project.' })
        } finally {
          inFlight = null
        }
      }

      saveRef.current = (replace) => void save(replace)
      updateDraft(true)
      unsubscribe = watchWorkspace(() => updateDraft(true))
      window.addEventListener('beforeunload', preventUnsavedExit)
      setReady(true)
    }

    void initialize().catch(() => {
      if (stopped) return
      setDraftAvailable(Object.keys(readProjectDraft(projectId, userId)).length > 0)
      setLoadError('Could not load this project.')
    })
    return () => {
      stopped = true
      controller.abort()
      clearTimeout(timer)
      unsubscribe.forEach((stop) => stop())
      window.removeEventListener('beforeunload', preventUnsavedExit)
      saveRef.current = () => {}
    }
  }, [projectId, userId, attempt, offline])

  function reopen(useDraft: boolean) {
    setReady(false)
    setLoadError(null)
    setStatus({ state: 'idle' })
    setOffline(useDraft)
    setAttempt((count) => count + 1)
  }

  if (!ready) {
    return (
      <div className="grid h-screen place-content-center gap-3 bg-bg p-6 text-center text-text-primary">
        <p role={loadError ? 'alert' : 'status'}>{loadError ?? 'Loading project…'}</p>
        {loadError && (
          <div className="flex justify-center gap-4">
            <button className="underline" onClick={() => reopen(false)}>Retry</button>
            {draftAvailable && <button className="underline" onClick={() => reopen(true)}>Open local draft</button>}
          </div>
        )}
      </div>
    )
  }

  return (
    <ProjectSaveContext.Provider value={{ isDirty, status, save: (replace) => saveRef.current(replace) }}>
      <div className="flex h-dvh min-h-0 flex-col">
        {offline && (
          <div role="status" className="flex flex-wrap items-center justify-center gap-x-3 border-b border-border-theme bg-surface px-4 py-2 text-sm text-text-primary">
            <span>Working from a local draft. Only sections available in this browser are shown.</span>
            <button className="underline disabled:opacity-50" disabled={isDirty} onClick={() => reopen(false)}>Reconnect</button>
          </div>
        )}
        {children}
      </div>
    </ProjectSaveContext.Provider>
  )
}
