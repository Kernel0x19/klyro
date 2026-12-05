'use client'
import type { CSSProperties } from 'react'
import { useKMapStore } from '@/stores/useKMapStore'
import { getGrayOrder, getGridConfig, getMintermAt, getMintermAt5 } from '@/lib/kmap/kMapLayout'
import KMapCell from './KMapCell'
import GroupOverlay from './GroupOverlay'

function MapTable({ half }: { half?: 0 | 1 }) {
  const { variables, variableNames, cellValues, groups } = useKMapStore()
  const { rowBits, colBits, numRows, numCols } = getGridConfig(variables)
  const rowLabel = variableNames.slice(0, rowBits).join(' ')
  const colLabel = variableNames.slice(rowBits, rowBits + colBits).join(' ')
  const halfLabel = half === undefined ? undefined : `${variableNames[4]} = ${half}`
  const cell = half === undefined ? 88 : 76
  const headerWidth = 64
  const headerHeight = 48
  const styles = {
    '--kmap-cell-max': `${cell}px`,
    '--kmap-header-width': `calc(var(--kmap-cell-size) * ${headerWidth} / ${cell})`,
    '--kmap-header-height': `calc(var(--kmap-cell-size) * ${headerHeight} / ${cell})`,
  } as CSSProperties

  function mintermAt(row: number, col: number) {
    return variables === 5 ? getMintermAt5(row, col, half ?? 0) : getMintermAt(row, col, variables)
  }

  return (
    <div className="flex shrink-0 flex-col items-center gap-2">
      {halfLabel && <span className="rounded-md border border-border-theme bg-surface px-2.5 py-1 font-mono text-xs font-semibold">{halfLabel}</span>}
      <div className="kmap-grid relative" style={styles}>
        <table className="kmap-grid-table" aria-label={halfLabel ? `Karnaugh map, ${halfLabel}` : 'Karnaugh map'}>
          <thead>
            <tr>
              <th className="kmap-axis-corner" aria-label={`Rows ${rowLabel}, columns ${colLabel}`}>
                <span className="absolute bottom-0.5 left-0.5 px-0.5">{rowLabel}</span>
                <span className="absolute right-0.5 top-0.5 px-0.5">{colLabel}</span>
              </th>
              {getGrayOrder(colBits).map((bits) => (
                <th key={bits} scope="col">{bits.toString(2).padStart(colBits, '0')}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {getGrayOrder(rowBits).map((bits, row) => (
              <tr key={bits}>
                <th scope="row">{bits.toString(2).padStart(rowBits, '0')}</th>
                {Array.from({ length: numCols }, (_, col) => {
                  const minterm = mintermAt(row, col)
                  return <KMapCell key={minterm} minterm={minterm} value={cellValues[minterm] ?? 0} />
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <GroupOverlay groups={groups} variables={variables} half={half}
          rows={numRows} cols={numCols} cell={cell} headerWidth={headerWidth}
          headerHeight={headerHeight} mintermAt={mintermAt} />
      </div>
    </div>
  )
}

export default function KMapGrid() {
  const variables = useKMapStore((store) => store.variables)

  return (
    <div className="flex flex-wrap justify-center gap-x-5 gap-y-5">
      {variables === 5 ? <><MapTable half={0} /><MapTable half={1} /></> : <MapTable />}
    </div>
  )
}
