'use client'
import KMapControls from './KMapControls'
import TruthTableEditor from './TruthTableEditor'
import KMapGrid from './KMapGrid'
import ExpressionOutput from './ExpressionOutput'

interface KMapModuleProps {
  projectId?: string
  userId?: string | undefined
}

export default function KMapModule({ projectId, userId }: KMapModuleProps) {
  return (
    <main className="kmap-workspace flex min-h-0 flex-1 flex-col overflow-auto lg:overflow-hidden">
      <KMapControls projectId={projectId} />
      <div id="kmap-export-area" className="kmap-layout bg-bg">
        <div className="kmap-map-panel min-w-0">
          <div className="kmap-map-stage flex min-h-0 flex-1 p-3 sm:p-6">
            <section aria-labelledby="kmap-heading" className="m-auto w-fit max-w-full rounded-xl border border-border-theme bg-bg p-3 shadow-sm sm:p-5">
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h1 id="kmap-heading" className="text-base font-bold text-text-primary">Karnaugh map</h1>
                <p className="text-xs text-text-secondary">Select a cell to cycle 0 → 1 → X</p>
              </div>
              <KMapGrid />
            </section>
          </div>
          <ExpressionOutput userId={userId} />
        </div>
        <TruthTableEditor />
      </div>
    </main>
  )
}
