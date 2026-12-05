'use client'
import { useKMapStore } from '@/stores/useKMapStore'

export default function TruthTableEditor() {
  const { variables, variableNames, cellValues, toggleCell, hoveredMinterm, setHoveredMinterm } = useKMapStore()
  const names = variableNames.slice(0, variables)

  return (
    <section aria-labelledby="kmap-truth-heading" className="kmap-truth flex min-h-0 min-w-0 flex-col bg-bg">
      <div className="flex items-baseline justify-between gap-2 border-b border-border-theme bg-surface px-4 py-3">
        <h2 id="kmap-truth-heading" className="text-sm font-bold text-text-primary">Truth table</h2>
        <span className="text-xs text-text-secondary">{cellValues.length} rows</span>
      </div>
      <div className="kmap-truth-scroll min-h-0 flex-1 overflow-y-auto">
        <table className="w-full table-fixed border-separate border-spacing-0 text-center font-mono text-xs" aria-labelledby="kmap-truth-heading">
          <thead className="sticky top-0 z-10 bg-surface text-text-secondary">
            <tr>
              <th scope="col" className="border-b border-border-theme py-2">#</th>
              {names.map((name) => <th key={name} scope="col" className="border-b border-border-theme py-2">{name}</th>)}
              <th scope="col" className="w-14 border-b border-border-theme py-2">Out</th>
            </tr>
          </thead>
          <tbody>
            {cellValues.map((value, minterm) => (
              <tr key={minterm} data-highlighted={hoveredMinterm === minterm}
                className="kmap-truth-row" onMouseEnter={() => setHoveredMinterm(minterm)}
                onMouseLeave={() => setHoveredMinterm(null)}>
                <th scope="row" className="font-normal text-text-secondary">{minterm}</th>
                {names.map((name, index) => (
                  <td key={name}>{(minterm >> (variables - 1 - index)) & 1}</td>
                ))}
                <td className="py-1">
                  <button type="button" onClick={() => toggleCell(minterm)}
                    onFocus={() => setHoveredMinterm(minterm)} onBlur={() => setHoveredMinterm(null)}
                    aria-label={`Output for minterm ${minterm}: ${value}`}
                    data-value={value} className="kmap-truth-value">
                    {value}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
