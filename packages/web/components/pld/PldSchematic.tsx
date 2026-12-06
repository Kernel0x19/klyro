import { useId } from 'react'
import type { PldProgram } from '@klyro/core'
import { outputEquation, productLiterals } from '@/lib/pld/equations'

const width = 840
const firstRailY = 67
const inputPitch = 42
const invertedOffset = 17
const railJunctionX = 62
const railEndX = 688
const firstTermX = 132
const termPitch = 73
const orGateX = 700
const outputPitch = 62

function railY(input: number, inverted: boolean) {
  return firstRailY + input * inputPitch + (inverted ? invertedOffset : 0)
}

function productLabel(tokens: string[], enabled: boolean) {
  if (!tokens.length) return [enabled ? '1' : '—']
  const lines: string[] = []
  let line = ''
  for (const literal of tokens) {
    const token = literal.replaceAll("'", '′')
    const next = line ? `${line}·${token}` : token
    if (line && next.length > 10) {
      lines.push(line + '·')
      line = token
    } else {
      line = next
    }
  }
  lines.push(line)
  return lines
}

export default function PldSchematic({ program }: { program: PldProgram }) {
  const titleId = useId()
  const descriptionId = useId()
  const pal = program.device === 'pal'
  const device = pal ? 'PAL' : 'PLA'
  const andY = railY(program.inputs.length - 1, true) + 24
  const orTop = andY + 135
  const lastOutputY = orTop + (program.outputs.length - 1) * outputPitch
  const height = lastOutputY + 47
  const equations = program.outputs.map((_, index) => outputEquation(program, index))
  const outputLabels = program.outputs.map(({ name }, index) => `${name} = ${equations[index]}`)

  return (
    <>
      <div role="region" aria-label="Scrollable logic schematic" tabIndex={0}
        className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-label">
        <svg role="img" aria-labelledby={titleId} aria-describedby={descriptionId}
          viewBox={`0 0 ${width} ${height}`} width={width} height={height}
          className="block h-auto w-full min-w-[700px] bg-bg font-mono text-text-primary">
          <title id={titleId}>{device} circuit schematic</title>
          <desc id={descriptionId}>
            {pal ? 'Programmable AND plane and fixed OR plane.' : 'Programmable AND and OR planes.'}{' '}
            Dots mark connections. Dashed columns indicate disabled product terms. {outputLabels.join('. ')}.
          </desc>

          <rect x={14} y={37} width={812} height={andY + 72 - 37} rx={10} fill="var(--surface)" fillOpacity={0.55} />
          <rect x={14} y={orTop - 38} width={812} height={height - orTop + 22} rx={10} fill="var(--surface)" fillOpacity={0.55} />
          <g fill="currentColor" fontSize={13} fontWeight={700}>
            <text x={24} y={26}>AND plane</text>
            <text x={24} y={orTop - 48}>OR plane</text>
            <text x={24} y={orTop - 31} fill="var(--text-secondary)" fontSize={12} fontWeight={500}>
              {pal ? 'Fixed' : 'Programmable'}
            </text>
          </g>

          {program.inputs.map(({ name }, index) => {
            const directY = railY(index, false)
            const inverseY = railY(index, true)
            return (
              <g key={name}>
                <path d={`M ${railJunctionX} ${directY} H ${railEndX} M ${railJunctionX} ${directY} V ${inverseY} H 73 M 94 ${inverseY} H ${railEndX}`}
                  fill="none" stroke="var(--text-secondary)" strokeWidth={1.15} />
                <circle cx={railJunctionX} cy={directY} r={2.8} fill="var(--text-secondary)" />
                <path d={`M 73 ${inverseY - 6} L 88 ${inverseY} L 73 ${inverseY + 6} Z`}
                  fill="var(--background)" stroke="var(--text-secondary)" />
                <circle cx={91} cy={inverseY} r={3} fill="var(--background)" stroke="var(--text-secondary)" />
                <g fill="currentColor" fontSize={13} dominantBaseline="middle">
                  <text x={railJunctionX - 8} y={directY} textAnchor="end">{name}</text>
                  <text x={railEndX + 10} y={directY}>{name}</text>
                  <text x={railEndX + 10} y={inverseY}>{name}′</text>
                </g>
              </g>
            )
          })}

          {program.outputs.map(({ name }, index) => {
            const y = orTop + index * outputPitch
            const hasNoTerms = equations[index] === '0'
            return (
              <g key={name}>
                <path d={`M 102 ${y} H ${orGateX + 6} M ${orGateX + 47} ${y} h 19`}
                  fill="none" stroke="var(--text-secondary)" strokeWidth={1.25} />
                <path d={`M ${orGateX} ${y - 17} Q ${orGateX + 13} ${y} ${orGateX} ${y + 17} Q ${orGateX + 31} ${y + 18} ${orGateX + 47} ${y} Q ${orGateX + 31} ${y - 18} ${orGateX} ${y - 17} Z`}
                  fill="var(--fsm-chart-label-bg)" stroke="var(--fsm-chart-label)" strokeWidth={1.5} />
                <text x={orGateX + 73} y={y} fontSize={13} fontWeight={700} dominantBaseline="middle" fill="currentColor">
                  {name}{hasNoTerms && <tspan x={orGateX + 73} dy={16} fill="var(--text-secondary)" fontSize={12}> = 0</tspan>}
                </text>
              </g>
            )
          })}

          {program.terms.map(({ enabled, literals, outputs }, index) => {
            const x = firstTermX + index * termPitch
            const tokens = productLiterals(program.inputs, literals)
            const label = productLabel(tokens, enabled)
            const ink = enabled ? 'var(--fsm-chart-label)' : 'var(--text-secondary)'
            const activeOutputs = new Set(outputs)
            return (
              <g key={index} data-product-term={index + 1} data-enabled={enabled}>
                <title>{`P${index + 1}: ${label.join('')}${enabled ? '' : ' (disabled)'}`}</title>
                <g stroke={ink} strokeWidth={1.4} opacity={enabled ? 1 : 0.6}>
                  <path d={`M ${x} 49 V ${andY} M ${x} ${andY + 33} V ${lastOutputY + 19}`}
                    strokeDasharray={enabled ? undefined : '4 4'} fill="none" />
                  <path d={`M ${x - 17} ${andY} h 34 v 16 a 17 17 0 0 1 -34 0 Z`}
                    fill={enabled ? 'var(--fsm-chart-label-bg)' : 'var(--background)'} />
                </g>
                <text x={x} y={46} textAnchor="middle" fontSize={11} fontWeight={600} fill={ink}>P{index + 1}</text>
                <text x={x} y={andY + 49} textAnchor="middle" fontSize={13} fontWeight={700} fill={ink}
                  stroke="var(--background)" strokeWidth={5} strokeLinejoin="round" paintOrder="stroke"
                  data-product-label>
                  {label.map((line, lineIndex) => (
                    <tspan key={lineIndex} x={x} dy={lineIndex ? 14 : 0}>{line}</tspan>
                  ))}
                </text>
                <g fill={ink} stroke="var(--background)" strokeWidth={1} opacity={enabled ? 1 : 0.6}>
                  {literals.map((literal, input) => literal !== null && (
                    <circle key={input} cx={x} cy={railY(input, literal === 0)} r={4}
                      data-and-input={program.inputs[input]?.name} data-inverted={literal === 0} />
                  ))}
                  {program.outputs.map(({ name }, output) => activeOutputs.has(output) && (
                    <circle key={name} cx={x} cy={orTop + output * outputPitch} r={4}
                      data-or-output={name} data-fixed={pal} />
                  ))}
                </g>
              </g>
            )
          })}
        </svg>
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-border-theme px-4 py-2.5 text-xs text-text-secondary">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="size-2 rounded-full bg-[var(--fsm-chart-label)]" />Connection
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="w-4 border-t border-dashed border-text-secondary" />Disabled term
        </span>
      </div>
    </>
  )
}
