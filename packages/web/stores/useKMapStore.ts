'use client'
/**
 * Klyro — Karnaugh Map (K-Map) Visualizer Store (Zustand)
 *
 * State management for 2, 3, 4, and 5-variable Karnaugh Maps:
 * - Dynamic cell value manipulation (0, 1, X / Don't Care)
 * - Real-time re-derivation of Prime Implicants, Essential PIs, minimal SOP & POS expressions
 * - Quine-McCluskey step-by-step educational breakdown
 * - Visual grouping overlay generation with toroidal wrap-around handling
 * - Bi-directional hover highlighting between Truth Table, K-Map Grid, and Expression Terms
 */

import { create } from 'zustand'
import type { CellValue, Implicant, KMapGroup, SavedKMapState } from '@/lib/kmap/types'
import { findPrimeImplicants, buildSOPTerm } from '@/lib/kmap/quineMcCluskey'
import { selectMinimalCover } from '@/lib/kmap/petrick'
import { toSOP, toPOS } from '@/lib/kmap/expressionBuilder'
import { buildKMapGroups } from '@/lib/kmap/groupFinder'
import { parseSOP } from '@/lib/kmap/parseSOP'


// ── Types ─────────────────────────────────────────────────────────────────────

export type VarCount = 2 | 3 | 4 | 5

interface KMapState {
  variables: VarCount
  variableNames: string[]  // always length 5; slice to `variables` when needed
  cellValues: CellValue[]  // length = 2^variables

  // Derived (recomputed on every change)
  minterms: number[]
  dontCares: number[]
  maxterms: number[]
  primeImplicants: Implicant[]
  essentialPIs: Implicant[]
  minimalSOP: string
  minimalPOS: string
  groups: KMapGroup[]

  // QM step-by-step working (for the step panel)
  qmSteps: QMStep[]

  // Active hover highlighting between Truth Table and K-Map cells
  hoveredMinterm: number | null
  setHoveredMinterm: (m: number | null) => void

  // Active hover highlighting for K-Map groups
  hoveredGroupId: string | null
  setHoveredGroupId: (id: string | null) => void

  // Actions
  setVariables: (n: VarCount) => void
  setVariableName: (index: number, name: string) => string | null
  toggleCell: (minterm: number) => void
  setCellValue: (minterm: number, val: CellValue) => void
  reset: () => void
  resetProject: () => void

  // Quick-fill actions
  fillAll: (val: CellValue) => void
  invertCells: () => void

  /** Parse a SOP string and fill in the K-Map cells that match the expression */
  loadFromSOP: (sop: string) => string | null

  /** Persistence: snapshot for Supabase */
  toSnapshot: () => SavedKMapState
  loadSnapshot: (snap: SavedKMapState) => void
}

// ── QM Steps ──────────────────────────────────────────────────────────────────

export interface QMStep {
  round: number
  /** Implicants produced in this round (before merging) */
  implicants: Array<{
    expression: string
    minterms: number[]
    merged: boolean
  }>
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeDefaultCells(variables: VarCount): CellValue[] {
  return Array<CellValue>(1 << variables).fill(0)
}

function recompute(
  variables: VarCount,
  variableNames: string[],
  cellValues: CellValue[]
): Pick<
  KMapState,
  | 'minterms'
  | 'dontCares'
  | 'maxterms'
  | 'primeImplicants'
  | 'essentialPIs'
  | 'minimalSOP'
  | 'minimalPOS'
  | 'groups'
  | 'qmSteps'
> {
  const minterms: number[] = []
  const dontCares: number[] = []
  const maxterms: number[] = []

  for (let i = 0; i < cellValues.length; i++) {
    if (cellValues[i] === 1) minterms.push(i)
    else if (cellValues[i] === 'X') dontCares.push(i)
    else maxterms.push(i)
  }

  const names = variableNames.slice(0, variables)

  // SOP minimization
  const sopPIs = findPrimeImplicants(minterms, dontCares, variables, names)
  const { essential, cover } = selectMinimalCover(sopPIs, minterms)
  const minimalSOP = minterms.length === 0 ? '0' : toSOP(cover)

  // POS minimization (run QM on maxterms as "minterms of f'")
  const posPIs = findPrimeImplicants(maxterms, dontCares, variables, names)
  const { cover: posCover } = selectMinimalCover(posPIs, maxterms)
  const minimalPOS = maxterms.length === 0 ? '1' : toPOS(posCover, names)

  const groups = buildKMapGroups(cover, essential)

  // Build QM steps for the step-by-step panel
  const qmSteps = buildQMSteps(minterms, dontCares, variables, names)

  return {
    minterms,
    dontCares,
    maxterms,
    primeImplicants: sopPIs,
    essentialPIs: essential,
    minimalSOP,
    minimalPOS,
    groups,
    qmSteps,
  }
}

/** Re-runs QM and captures each merge round for display */
function buildQMSteps(
  minterms: number[],
  dontCares: number[],
  numVars: number,
  varNames: string[]
): QMStep[] {
  interface Raw { value: number; mask: number; allMinterms: number[]; combined: boolean }
  function isPow2(n: number) { return n > 0 && (n & (n - 1)) === 0 }
  const all = [...new Set([...minterms, ...dontCares])]
  if (all.length === 0) return []

  let current: Raw[] = all.map((m) => ({ value: m, mask: 0, allMinterms: [m], combined: false }))
  const steps: QMStep[] = []
  let round = 0

  while (current.length > 0) {
    const next: Raw[] = []
    const seen = new Set<string>()
    for (const impl of current) impl.combined = false

    for (let i = 0; i < current.length; i++) {
      for (let j = i + 1; j < current.length; j++) {
        const a = current[i] as Raw
        const b = current[j] as Raw
        if (a.mask !== b.mask) continue
        const diff = a.value ^ b.value
        if (!isPow2(diff)) continue
        const key = `${a.value & b.value}|${a.mask | diff}`
        if (!seen.has(key)) {
          seen.add(key)
          next.push({ value: a.value & b.value, mask: a.mask | diff, allMinterms: [...new Set([...a.allMinterms, ...b.allMinterms])], combined: false })
        }
        ;(current[i] as Raw).combined = true
        ;(current[j] as Raw).combined = true
      }
    }

    steps.push({
      round,
      implicants: current.map((impl) => ({
        expression: buildSOPTerm(impl.value, impl.mask, numVars, varNames),
        minterms: impl.allMinterms,
        merged: impl.combined,
      })),
    })

    current = next
    round++
  }

  return steps
}

// ── Store ─────────────────────────────────────────────────────────────────────

const DEFAULT_VAR_NAMES = ['A', 'B', 'C', 'D', 'E']
const DEFAULT_VARS: VarCount = 4

function normalizeVariableNames(names: string[]): string[] {
  const labels: string[] = []
  DEFAULT_VAR_NAMES.forEach((name, index) => {
    const saved = names[index]?.trim().toUpperCase()
    const fallback = [name, ...DEFAULT_VAR_NAMES].find((candidate) => !labels.includes(candidate))!
    labels.push(saved && /^[A-Z][A-Z0-9]?$/.test(saved) && !labels.includes(saved) ? saved : fallback)
  })
  return labels
}

export const useKMapStore = create<KMapState>((set, get) => {
  const initCells = makeDefaultCells(DEFAULT_VARS)
  const initDerived = recompute(DEFAULT_VARS, DEFAULT_VAR_NAMES, initCells)

  return {
    variables: DEFAULT_VARS,
    variableNames: [...DEFAULT_VAR_NAMES],
    cellValues: initCells,
    ...initDerived,
    hoveredMinterm: null,
    hoveredGroupId: null,

    setHoveredMinterm: (m) => set({ hoveredMinterm: m }),
    setHoveredGroupId: (id) => set({ hoveredGroupId: id }),

    fillAll: (val) => {
      const { variables, variableNames } = get()
      const cellValues = Array<CellValue>(1 << variables).fill(val)
      set({ cellValues, ...recompute(variables, variableNames, cellValues) })
    },

    invertCells: () => {
      const { variables, variableNames, cellValues } = get()
      const newCells = cellValues.map((v) => (v === 1 ? 0 : v === 0 ? 1 : 'X'))
      set({ cellValues: newCells, ...recompute(variables, variableNames, newCells) })
    },

    setVariables: (n) => {
      const cellValues = makeDefaultCells(n)
      const { variableNames } = get()
      set({ variables: n, cellValues, ...recompute(n, variableNames, cellValues) })
    },

    setVariableName: (index, name) => {
      const variableNames = [...get().variableNames]
      const label = name.trim().toUpperCase()
      if (!/^[A-Z][A-Z0-9]?$/.test(label)) return 'Use one or two letters or digits, starting with a letter.'
      if (variableNames.some((other, i) => i !== index && other === label)) return 'Each variable needs a unique name.'
      variableNames[index] = label
      const { variables, cellValues } = get()
      set({ variableNames, ...recompute(variables, variableNames, cellValues) })
      return null
    },

    toggleCell: (minterm) => {
      const { cellValues, variables, variableNames } = get()
      const cur = cellValues[minterm]
      const next: CellValue = cur === 0 ? 1 : cur === 1 ? 'X' : 0
      const newCells = [...cellValues]
      newCells[minterm] = next
      set({ cellValues: newCells, ...recompute(variables, variableNames, newCells) })
    },

    setCellValue: (minterm, val) => {
      const { cellValues, variables, variableNames } = get()
      const newCells = [...cellValues]
      newCells[minterm] = val
      set({ cellValues: newCells, ...recompute(variables, variableNames, newCells) })
    },

    reset: () => {
      const { variables, variableNames } = get()
      const cellValues = makeDefaultCells(variables)
      set({ cellValues, hoveredMinterm: null, hoveredGroupId: null, ...recompute(variables, variableNames, cellValues) })
    },

    resetProject: () => {
      const cellValues = makeDefaultCells(DEFAULT_VARS)
      set({ variables: DEFAULT_VARS, variableNames: [...DEFAULT_VAR_NAMES], cellValues,
        hoveredMinterm: null, hoveredGroupId: null, ...recompute(DEFAULT_VARS, DEFAULT_VAR_NAMES, cellValues) })
    },

    loadFromSOP: (sop) => {
      const { variables, variableNames } = get()
      const parsed = parseSOP(sop, variableNames.slice(0, variables))
      if (!parsed.terms) return parsed.error
      const cellValues = makeDefaultCells(variables).map<CellValue>((_, minterm) =>
        parsed.terms.some((term) => term.every(({ varIndex, inverted }) =>
          Boolean(minterm & (1 << (variables - 1 - varIndex))) !== inverted
        )) ? 1 : 0
      )
      set({ cellValues, ...recompute(variables, variableNames, cellValues) })
      return null
    },

    toSnapshot: (): SavedKMapState => {
      const { variables, variableNames, cellValues } = get()
      return {
        version: '1.0',
        variables,
        variableNames: [...variableNames],
        cellValues: [...cellValues] as (0 | 1 | 'X')[],
      }
    },

    loadSnapshot: (snap) => {
      const variables = snap.variables >= 2 && snap.variables <= 5 && Number.isInteger(snap.variables)
        ? snap.variables : DEFAULT_VARS
      const variableNames = normalizeVariableNames(snap.variableNames ?? [])
      const cellValues = makeDefaultCells(variables).map((_, index) => {
        const cell = snap.cellValues?.[index]
        return cell === 1 || cell === 'X' ? cell : 0
      })
      set({ variables, variableNames, cellValues, ...recompute(variables, variableNames, cellValues) })
    },
  }
})
