'use client'
import { useEffect, useState, type ReactNode } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { Copy, Check, ChevronDown, ChevronUp, Cpu } from 'lucide-react'
import { useKMapStore } from '@/stores/useKMapStore'
import { useBoardStore } from '@/stores/useBoardStore'
import { useEditorEdgesStore } from '@/stores/useEditorEdgesStore'
import { useToastStore } from '@/stores/useToastStore'
import { getICDefinition } from '@/lib/icLibrary'
import { synthesizeCircuitFromSOP, type SynthesisResult } from '@/lib/kmap/circuitSynthesizer'
import { createProjectWithBoardState } from '@/lib/circuitService'
import type { SavedBoardState } from '@/lib/boardStateSerializer'
import type { KMapGroup } from '@/lib/kmap/types'
import BuildCircuitModal from './BuildCircuitModal'

interface ExpressionOutputProps {
  userId?: string | undefined
}

function ExpressionRow({ label, text, children }: { label: string; text: string; children?: ReactNode }) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timer)
  }, [copied])

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
    } catch {
      useToastStore.getState().showToast('Could not copy the expression.')
    }
  }

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 border-b border-border-theme px-3 py-2.5 last:border-b-0 sm:px-4">
      <div className="min-w-0">
        <h3 className="mb-0.5 text-xs font-bold text-text-secondary">{label}</h3>
        <div className="font-mono text-sm font-semibold break-words text-text-primary">{children ?? text}</div>
      </div>
      <button type="button" onClick={copy} data-kmap-export-ignore
        aria-label={`Copy ${label}`} title={`Copy ${label}`} className="kmap-button">
        {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
      </button>
      <span role="status" className="sr-only">{copied ? `${label} copied` : ''}</span>
    </div>
  )
}

/** Render an SOP string with color-coded terms matching group colors. */
function ColoredSOP({
  sop,
  groups,
}: {
  sop: string
  groups: KMapGroup[]
}) {
  const hoveredGroupId = useKMapStore((s) => s.hoveredGroupId)
  const setHoveredGroupId = useKMapStore((s) => s.setHoveredGroupId)

  if (!sop || sop === '0') return <span className="text-text-primary font-mono text-lg font-medium">0</span>
  if (sop === '1') return <span className="text-[var(--kmap-one-text)] font-mono text-lg font-bold">1</span>

  const terms = sop.split(' + ')
  return (
    <span className="font-mono text-lg md:text-xl tracking-wide select-text flex flex-wrap items-center gap-y-1">
      {terms.map((term, i) => {
        const group = groups.find((g) => g.implicant.expression === term)
        const isHovered = Boolean(group && hoveredGroupId === group.id)
        const groupNumber = group?.groupNumber ?? (group ? groups.indexOf(group) + 1 : i + 1)

        return (
          <span key={i} className="inline-flex items-center">
            <span
              onMouseEnter={() => group && setHoveredGroupId(group.id)}
              onMouseLeave={() => setHoveredGroupId(null)}
              style={{
                color: group ? `color-mix(in srgb, ${group.color} 60%, var(--text-primary))` : 'var(--text-primary)',
                backgroundColor: isHovered && group ? `${group.color}22` : 'transparent',
                borderColor: isHovered && group ? group.color : 'transparent',
              }}
              className={`font-bold px-1.5 py-0.5 rounded transition-all cursor-pointer border inline-flex items-center gap-1 ${
                isHovered ? 'ring-2 shadow-xs' : 'hover:bg-surface-elevated'
              }`}
              title={group ? `Group ${groupNumber}: ${term}` : undefined}
            >
              <span>{term}</span>
              {group && (
                <span
                  className="text-[10px] px-1 py-0.2 rounded font-sans font-semibold tracking-wider uppercase opacity-85"
                  style={{
                    backgroundColor: `${group.color}33`,
                  }}
                >
                  G{groupNumber}
                </span>
              )}
            </span>
            {i < terms.length - 1 && (
              <span className="text-text-secondary mx-2 font-normal select-none">+</span>
            )}
          </span>
        )
      })}
    </span>
  )
}

export default function ExpressionOutput({ userId }: ExpressionOutputProps) {
  const router = useRouter()
  const pathname = usePathname()
  const {
    minimalSOP,
    minimalPOS,
    minterms,
    maxterms,
    dontCares,
    groups,
    essentialPIs,
    primeImplicants,
    variableNames,
    variables,
    hoveredGroupId,
    setHoveredGroupId,
  } = useKMapStore()
  const [showPIs, setShowPIs] = useState(false)

  const canonicalSOP = (() => {
    if (minterms.length === 0 && dontCares.length === 0) return '0'
    const mPart = minterms.length > 0 ? `Σ m(${minterms.join(', ')})` : 'Σ m(∅)'
    const dPart = dontCares.length > 0 ? ` + d(${dontCares.join(', ')})` : ''
    return `${mPart}${dPart}`
  })()

  const canonicalPOS = (() => {
    if (maxterms.length === 0 && dontCares.length === 0) return '1'
    const mPart = maxterms.length > 0 ? `Π M(${maxterms.join(', ')})` : 'Π M(∅)'
    const dPart = dontCares.length > 0 ? ` · d(${dontCares.join(', ')})` : ''
    return `${mPart}${dPart}`
  })()

  // Confirmation modal state
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [pendingSynthesis, setPendingSynthesis] = useState<SynthesisResult | null>(null)

  /**
   * Applies the synthesized result directly onto the current board store.
   */
  function applyToCurrentBoard(result: SynthesisResult) {
    const board = useBoardStore.getState()
    board.resetBoard()

    for (const slot of result.slots) {
      const def = getICDefinition(slot.partNumber)
      if (def) {
        board.assignIC(slot.slotId, {
          partNumber: def.part,
          name: def.name,
          packageType: def.packageType,
          family: def.family,
          delay: def.delay,
          vcc: def.vcc,
          gnd: def.gnd,
        })
      }
    }

    useEditorEdgesStore.getState().setEdges(result.edges)
  }

  /**
   * Triggered when clicking "Build Circuit".
   * If the current board already has components or wires, prompts for confirmation.
   * If the board is empty, builds directly without prompt.
   */
  function handleBuildCircuit() {
    if (!minimalSOP) {
      useToastStore.getState().showToast('No SOP expression available to build.')
      return
    }

    const result = synthesizeCircuitFromSOP(minimalSOP, variableNames.slice(0, variables))
    if (!result.success) {
      useToastStore.getState().showToast(result.error ?? 'Failed to build circuit.')
      return
    }

    const board = useBoardStore.getState()
    const edges = useEditorEdgesStore.getState().edges
    const hasExisting = board.icSlots.some((s) => s.icDefinition !== null) || edges.length > 0

    if (hasExisting) {
      setPendingSynthesis(result)
      setIsModalOpen(true)
    } else {
      // Board is empty: build directly
      applyToCurrentBoard(result)
      useToastStore.getState().showToast('Circuit synthesized and placed on Board!')
      router.push(pathname, { scroll: false })
    }
  }

  /**
   * Overwrite the current board with the synthesized circuit.
   */
  function handleOverwrite() {
    if (!pendingSynthesis) return
    applyToCurrentBoard(pendingSynthesis)
    setIsModalOpen(false)
    setPendingSynthesis(null)
    useToastStore.getState().showToast('Circuit synthesized and placed on Board!')
    router.push(pathname, { scroll: false })
  }

  /**
   * Create a new project initialized with the synthesized circuit.
   */
  async function handleCreateNew() {
    if (!pendingSynthesis) return
    setIsSubmitting(true)

    const projectName = `K-Map: ${minimalSOP}`
    const newBoardState: SavedBoardState = {
      version: '0.1.0',
      icSlots: Array.from({ length: 5 }, (_, i) => {
        const slotId = `slot-${i + 1}`
        const synthSlot = pendingSynthesis.slots.find((s) => s.slotId === slotId)
        const icDef = synthSlot ? getICDefinition(synthSlot.partNumber) : null
        return {
          slotId,
          icDefinition: icDef
            ? {
                partNumber: icDef.part,
                name: icDef.name,
                packageType: icDef.packageType,
                family: icDef.family,
                delay: icDef.delay,
                vcc: icDef.vcc,
                gnd: icDef.gnd,
              }
            : null,
        }
      }),
      edges: pendingSynthesis.edges.map((e) => ({
        id: e.id,
        source: e.source,
        sourceHandle: e.sourceHandle ?? null,
        target: e.target,
        targetHandle: e.targetHandle ?? null,
      })),
      inputStates: {},
      isPowerOn: true,
    }

    try {
      const { projectId: newId, error } = await createProjectWithBoardState(
        userId,
        projectName,
        newBoardState
      )

      if (error) {
        useToastStore.getState().showToast(`Error creating project: ${error}`)
        setIsSubmitting(false)
        return
      }

      setIsModalOpen(false)
      setPendingSynthesis(null)
      setIsSubmitting(false)
      useToastStore.getState().showToast('New project created with synthesized circuit!')

      router.push(`/editor/${newId}`, { scroll: false })
    } catch {
      useToastStore.getState().showToast('Failed to create new project.')
      setIsSubmitting(false)
    }
  }

  return (
    <>
      {/* Confirmation Modal */}
      <BuildCircuitModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false)
          setPendingSynthesis(null)
        }}
        onOverwrite={handleOverwrite}
        onCreateNew={handleCreateNew}
        isSubmitting={isSubmitting}
      />

      <section aria-label="Boolean expressions" className="kmap-expressions shrink-0 border-t border-border-theme bg-surface">
        <div className="grid sm:grid-cols-2 sm:divide-x sm:divide-border-theme">
          <div className="min-w-0 border-b border-border-theme sm:border-b-0">
            <ExpressionRow label="SOP" text={minimalSOP}>
              <ColoredSOP sop={minimalSOP} groups={groups} />
            </ExpressionRow>
            <ExpressionRow label="Canonical SOP" text={canonicalSOP} />
          </div>
          <div className="min-w-0">
            <ExpressionRow label="POS" text={minimalPOS}>
              <span className="text-lg">{minimalPOS || '—'}</span>
            </ExpressionRow>
            <ExpressionRow label="Canonical POS" text={canonicalPOS} />
          </div>
        </div>
        <div data-kmap-export-ignore className="flex flex-wrap items-center justify-between gap-2 border-t border-border-theme px-3 py-2 sm:justify-end sm:px-4">
          {primeImplicants.length > 0 && (
            <button type="button" className="kmap-button" aria-expanded={showPIs}
              aria-controls={showPIs ? 'kmap-prime-implicants' : undefined} onClick={() => setShowPIs((value) => !value)}>
              {showPIs ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronUp size={14} aria-hidden="true" />}
              Prime implicants
            </button>
          )}
          <button type="button" onClick={handleBuildCircuit} className="kmap-button kmap-primary">
            <Cpu size={15} aria-hidden="true" /> Build Circuit
          </button>
        </div>

        {/* Prime implicants detail */}
        {showPIs && primeImplicants.length > 0 && (
          <div id="kmap-prime-implicants" className="flex flex-col gap-2 border-t border-border-theme px-3 py-3 sm:px-4">
            <div className="flex items-start gap-3 text-sm">
              <span className="text-text-secondary font-semibold shrink-0 w-24">All PIs:</span>
              <div className="flex flex-wrap gap-2">
                {primeImplicants.map((pi, i) => {
                  const g = groups.find((g) => g.implicant.expression === pi.expression)
                  const isHovered = Boolean(g && hoveredGroupId === g.id)
                  const gNum = g?.groupNumber ?? (g ? groups.indexOf(g) + 1 : i + 1)
                  return (
                    <span
                      key={i}
                      onMouseEnter={() => g && setHoveredGroupId(g.id)}
                      onMouseLeave={() => setHoveredGroupId(null)}
                      className={`font-mono px-2 py-0.5 rounded text-xs sm:text-sm font-bold transition-all cursor-pointer border inline-flex items-center gap-1 ${
                        isHovered ? 'ring-2' : ''
                      }`}
                      style={{
                        color: g ? `color-mix(in srgb, ${g.color} 60%, var(--text-primary))` : 'var(--text-primary)',
                        backgroundColor: g ? (isHovered ? `${g.color}33` : `${g.color}1a`) : 'transparent',
                        borderColor: g ? (isHovered ? g.color : `${g.color}40`) : 'transparent',
                      }}
                      title={g ? `Group ${gNum}: ${pi.expression}` : undefined}
                    >
                      <span>{pi.expression}</span>
                      {g && (
                        <span className="text-[10px] font-sans opacity-80 font-normal">
                          (G{gNum})
                        </span>
                      )}
                    </span>
                  )
                })}
              </div>
            </div>
            <div className="flex items-start gap-3 text-sm">
              <span className="text-text-secondary font-semibold shrink-0 w-24">Essential:</span>
              <div className="flex flex-wrap gap-2">
                {essentialPIs.length === 0 ? (
                  <span className="text-text-secondary text-sm">none</span>
                ) : (
                  essentialPIs.map((pi, i) => {
                    const g = groups.find((g) => g.implicant.expression === pi.expression)
                    const isHovered = Boolean(g && hoveredGroupId === g.id)
                    const gNum = g?.groupNumber ?? (g ? groups.indexOf(g) + 1 : i + 1)
                    return (
                      <span
                        key={i}
                        onMouseEnter={() => g && setHoveredGroupId(g.id)}
                        onMouseLeave={() => setHoveredGroupId(null)}
                        className={`font-mono px-2 py-0.5 rounded text-xs sm:text-sm font-bold transition-all cursor-pointer border inline-flex items-center gap-1 ${
                          isHovered ? 'ring-2' : ''
                        }`}
                        style={{
                          color: g ? `color-mix(in srgb, ${g.color} 60%, var(--text-primary))` : 'var(--text-primary)',
                          backgroundColor: g ? (isHovered ? `${g.color}33` : `${g.color}1a`) : 'transparent',
                          borderColor: g ? (isHovered ? g.color : `${g.color}60`) : 'transparent',
                        }}
                        title={g ? `Group ${gNum}: ${pi.expression}` : undefined}
                      >
                        <span>{pi.expression}</span>
                        {g && (
                          <span className="text-[10px] font-sans opacity-80 font-normal">
                            (G{gNum})
                          </span>
                        )}
                      </span>
                    )
                  })
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    </>
  )
}
