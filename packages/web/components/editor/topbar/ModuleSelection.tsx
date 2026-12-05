'use client'
import { useState, useEffect } from 'react'
import { EDITOR_MODULES, resolveEditorModule, type EditorModule } from '@/lib/editorModules'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import ModuleTransitionOverlay from './ModuleTransitionOverlay'

interface ModuleSelectionProps {
  initialModule?: EditorModule | undefined
}

export default function ModuleSelection({ initialModule }: ModuleSelectionProps = {}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const pathname = usePathname()

  // Derive initial/active module immediately from searchParams or SSR prop
  const urlParam = searchParams?.get('module') ?? initialModule ?? 'board'
  const resolvedActive = resolveEditorModule(urlParam)

  // Optional optimistic override while a user click is in-flight
  const [optimistic, setOptimistic] = useState<EditorModule | null>(null)
  const active = optimistic ?? resolvedActive

  /** The param string of the module currently being navigated to, null when settled */
  const [pendingModule, setPendingModule] = useState<EditorModule | null>(null)

  // When searchParams settle, clear the pending state and optimistic override
  useEffect(() => {
    setOptimistic(null)
    if (pendingModule !== null) {
      setPendingModule(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  function handleSelect(module: EditorModule) {
    if (module === active) return // already on this module
    setOptimistic(module)

    // Show loading overlay immediately
    setPendingModule(module)

    const target = module === 'board' ? pathname : `${pathname}?module=${module}`
    router.push(target, { scroll: false })
  }

  return (
    <>
      {/* Module transition overlay — only visible during navigation */}
      <ModuleTransitionOverlay
        pendingModule={pendingModule}
        onSettled={() => setPendingModule(null)}
      />

      <div role="group" aria-label="Editor module" className="flex shrink-0 items-center justify-center gap-4 md:gap-6 xl:gap-10">
        {EDITOR_MODULES.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-current={active === id ? 'page' : undefined}
            onClick={() => handleSelect(id)}
            className={`whitespace-nowrap border-b pb-0.5 text-sm font-semibold transition-colors hover:border-label focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-label xl:text-xl ${
              active === id ? 'border-label text-label' : 'border-transparent'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </>
  )
}
