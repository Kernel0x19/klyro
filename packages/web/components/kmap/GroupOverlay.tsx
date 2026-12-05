'use client'
import type { MouseEvent } from 'react'
import type { KMapGroup } from '@/lib/kmap/types'
import { getGroupRects, getGroupRects5 } from '@/lib/kmap/kMapLayout'
import { useKMapStore, type VarCount } from '@/stores/useKMapStore'

interface GroupOverlayProps {
  groups: KMapGroup[]
  variables: VarCount
  half: 0 | 1 | undefined
  rows: number
  cols: number
  cell: number
  headerWidth: number
  headerHeight: number
  mintermAt: (row: number, col: number) => number
}

export default function GroupOverlay({
  groups, variables, half, rows, cols, cell, headerWidth, headerHeight, mintermAt,
}: GroupOverlayProps) {
  const { hoveredGroupId, setHoveredGroupId, setHoveredMinterm, toggleCell } = useKMapStore()
  const width = headerWidth + cols * cell
  const height = headerHeight + rows * cell
  const pad = 4

  function getMinterm(event: MouseEvent<SVGElement>) {
    const svg = event.currentTarget.ownerSVGElement
    if (!svg) return undefined
    const bounds = svg.getBoundingClientRect()
    const x = ((event.clientX - bounds.left) / bounds.width) * width - headerWidth
    const y = ((event.clientY - bounds.top) / bounds.height) * height - headerHeight
    const row = Math.floor(y / cell)
    const col = Math.floor(x / cell)
    return row >= 0 && row < rows && col >= 0 && col < cols ? mintermAt(row, col) : undefined
  }

  return (
    <svg aria-hidden="true" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
      {groups.map((group, index) => {
        const rects = variables === 5
          ? getGroupRects5(group.cells).filter((rect) => rect.half === half)
          : getGroupRects(group.cells, variables)
        const number = group.groupNumber ?? index + 1
        const hovered = group.id === hoveredGroupId
        const badgeWidth = 17 + String(number).length * 7

        return rects.map((rect, rectIndex) => {
          const x = headerWidth + rect.colStart * cell + pad
          const y = headerHeight + rect.rowStart * cell + pad
          const w = (rect.colEnd - rect.colStart + 1) * cell - pad * 2
          const h = (rect.rowEnd - rect.rowStart + 1) * cell - pad * 2
          return (
            <g key={`${group.id}-${rectIndex}`}>
              <rect x={x} y={y} width={w} height={h} rx={8}
                fill={group.color} fillOpacity={hovered ? 0.22 : 0.09}
                stroke={group.color} strokeWidth={hovered ? 3.5 : 2.5}
                strokeDasharray={group.isEssential ? undefined : '5 3'}
                className="pointer-events-auto cursor-pointer"
                onMouseEnter={() => setHoveredGroupId(group.id)}
                onMouseMove={(event) => setHoveredMinterm(getMinterm(event) ?? null)}
                onMouseLeave={() => { setHoveredGroupId(null); setHoveredMinterm(null) }}
                onClick={(event) => {
                  const minterm = getMinterm(event)
                  if (minterm !== undefined) toggleCell(minterm)
                }}
              >
                <title>{`Group ${number}: ${group.implicant.expression}`}</title>
              </rect>
              {rectIndex === 0 && (
                <g className="pointer-events-none" transform={`translate(${x + w - badgeWidth - 2} ${y + 2})`}>
                  <rect width={badgeWidth} height={16} rx={4} fill="var(--background)" stroke={group.color} />
                  <text x={badgeWidth / 2} y={11.5} textAnchor="middle" fill="var(--text-primary)"
                    fontSize="11" fontWeight="700" fontFamily="monospace">G{number}</text>
                </g>
              )}
            </g>
          )
        })
      })}
    </svg>
  )
}
