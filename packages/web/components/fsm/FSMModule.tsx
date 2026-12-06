'use client'
import React from 'react'
import { useFSMStore } from '@/stores/useFSMStore'
import FSMControls from './FSMControls'
import FSMDiagramCanvas from './FSMDiagramCanvas'
import ASMChartCanvas from './ASMChartCanvas'
import StateTablePanel from './StateTablePanel'

interface FSMModuleProps {
  projectId?: string | undefined
  userId?: string | undefined
}

export default function FSMModule({ projectId }: FSMModuleProps) {
  const hasStates = useFSMStore((s) => s.states.length > 0)
  const viewMode = useFSMStore((s) => s.viewMode)

  return (
    <div className="fsm-workspace flex min-h-0 flex-1 flex-col overflow-hidden bg-bg">
      <FSMControls projectId={projectId} />

      <div id="fsm-export-area" className="relative flex min-h-48 flex-1 overflow-hidden bg-bg">
        {!hasStates ? (
          <div className="fsm-empty-grid grid w-full place-items-center p-4">
            <div className="rounded-lg border border-border-theme bg-bg px-6 py-4 text-center shadow-sm">
              <p className="text-sm font-semibold text-text-primary">No states yet</p>
              <p className="mt-1 text-xs text-text-secondary">Add a state or choose a preset to start.</p>
            </div>
          </div>
        ) : (
          <>
            {viewMode !== 'asm' && <div className="min-w-0 flex-1"><FSMDiagramCanvas showLabel={viewMode === 'split'} /></div>}
            {viewMode !== 'diagram' && (
              <div className={`min-w-0 flex-1 ${viewMode === 'split' ? 'border-l border-border-theme' : ''}`}>
                <ASMChartCanvas key={viewMode} />
              </div>
            )}
          </>
        )}
      </div>

      <StateTablePanel />
    </div>
  )
}
