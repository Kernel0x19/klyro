import type { StateTableRow } from './types'

function markdownCell(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replace(/[\\|`*_[\]~]/g, '\\$&').replace(/\r\n|[\r\n]/g, '<br>')
}

const latexSpecial: Record<string, string> = {
  '\\': '\\textbackslash{}', '{': '\\{', '}': '\\}', '$': '\\$', '&': '\\&',
  '#': '\\#', '_': '\\_', '%': '\\%', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}',
}

function latexCell(value: string) {
  return value.replace(/[\\{}$&#_%~^]/g, (character) => latexSpecial[character] ?? character)
    .replace(/\r\n|[\r\n]/g, ' ')
}

export function exportStateTableToMarkdown(
  rows: StateTableRow[],
  inputNames: string[],
  outputNames: string[]
): string {
  if (rows.length === 0) return 'No states defined.'

  const headers = [
    'Present State',
    'Present Code',
    ...inputNames.map((inp) => `Input (${inp})`),
    'Next State',
    'Next Code',
    ...outputNames.map((out) => `Output (${out})`),
  ]

  const headerRow = `| ${headers.map(markdownCell).join(' | ')} |`
  const dividerRow = `| ${headers.map(() => '---').join(' | ')} |`

  const dataRows = rows.map((r) => {
    const cols = [
      markdownCell(r.presentStateName),
      `\`${r.presentStateCode}\``,
      ...inputNames.map((inp) => String(r.inputs[inp] ?? 0)),
      markdownCell(r.nextStateName),
      `\`${r.nextStateCode}\``,
      ...outputNames.map((out) => String(r.outputs[out] ?? 0)),
    ]
    return `| ${cols.join(' | ')} |`
  })

  return [headerRow, dividerRow, ...dataRows].join('\n')
}

export function exportStateTableToCSV(
  rows: StateTableRow[],
  inputNames: string[],
  outputNames: string[]
): string {
  const headers = [
    'Present State',
    'Present Code',
    ...inputNames,
    'Next State',
    'Next Code',
    ...outputNames,
  ]

  const quote = (value: string) => `"${value.replaceAll('"', '""')}"`
  const lines = [headers.map(quote).join(',')]

  rows.forEach((r) => {
    const cols = [
      quote(r.presentStateName),
      quote(r.presentStateCode),
      ...inputNames.map((inp) => String(r.inputs[inp] ?? 0)),
      quote(r.nextStateName),
      quote(r.nextStateCode),
      ...outputNames.map((out) => String(r.outputs[out] ?? 0)),
    ]
    lines.push(cols.join(','))
  })

  return lines.join('\n')
}

export function exportStateTableToLaTeX(
  rows: StateTableRow[],
  inputNames: string[],
  outputNames: string[]
): string {
  const colCount = 4 + inputNames.length + outputNames.length
  const colAlign = '|c'.repeat(colCount) + '|'

  const headers = [
    'Present State',
    'Code ($Q$)',
    ...inputNames.map((inp) => `In (${latexCell(inp)})`),
    'Next State',
    'Code ($D$)',
    ...outputNames.map((out) => `Out (${latexCell(out)})`),
  ]

  const lines: string[] = [
    `\\begin{table}[htbp]`,
    `\\centering`,
    `\\begin{tabular}{${colAlign}}`,
    `\\hline`,
    `${headers.join(' & ')} \\\\ \\hline`,
  ]

  rows.forEach((r) => {
    const cols = [
      latexCell(r.presentStateName),
      r.presentStateCode,
      ...inputNames.map((inp) => String(r.inputs[inp] ?? 0)),
      latexCell(r.nextStateName),
      r.nextStateCode,
      ...outputNames.map((out) => String(r.outputs[out] ?? 0)),
    ]
    lines.push(`${cols.join(' & ')} \\\\`)
  })

  lines.push(`\\hline`)
  lines.push(`\\end{tabular}`)
  lines.push(`\\caption{FSM State Transition Table}`)
  lines.push(`\\end{table}`)

  return lines.join('\n')
}
