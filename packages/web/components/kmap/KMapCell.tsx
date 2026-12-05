'use client'
import type { CellValue } from '@/lib/kmap/types'
import { useKMapStore } from '@/stores/useKMapStore'

export default function KMapCell({ minterm, value }: { minterm: number; value: CellValue }) {
  const { hoveredMinterm, setHoveredMinterm, toggleCell } = useKMapStore()

  return (
    <td className="relative">
      <button
        className="kmap-cell"
        type="button"
        data-value={value}
        data-highlighted={hoveredMinterm === minterm}
        aria-label={`Minterm ${minterm}: ${value}`}
        onClick={() => toggleCell(minterm)}
        onMouseEnter={() => setHoveredMinterm(minterm)}
        onMouseLeave={() => setHoveredMinterm(null)}
        onFocus={() => setHoveredMinterm(minterm)}
        onBlur={() => setHoveredMinterm(null)}
      >
        <span aria-hidden="true" className="kmap-minterm">{minterm}</span>
        {value}
      </button>
    </td>
  )
}
