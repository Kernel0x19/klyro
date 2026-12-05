import type { FSMTransition } from './types'

type Condition = { kind: 'always' | 'never' } | { kind: 'test'; clauses: { name: string; value: 0 | 1 }[] }

export function parseFSMCondition(expression: string, inputNames: string[]): Condition | null {
  const condition = expression.trim()
  if (!condition || /^(1|always|true)$/i.test(condition)) return { kind: 'always' }
  if (/^(0|false)$/i.test(condition)) return { kind: 'never' }

  const clauses: { name: string; value: 0 | 1 }[] = []
  for (const text of condition.split(/&&?|,/)) {
    const match = /^([!~])?\s*([a-z][\w]*)\s*(?:=\s*([01]))?$/i.exec(text.trim())
    if (!match || (match[1] && match[3])) return null
    const name = inputNames.find((input) => input.toUpperCase() === match[2]?.toUpperCase())
    if (!name) return null
    clauses.push({ name, value: match[1] || match[3] === '0' ? 0 : 1 })
  }
  return { kind: 'test', clauses }
}

export function getTransitionChoices(transitions: FSMTransition[], inputNames: string[]) {
  const choices = []
  for (const transition of transitions) {
    const condition = parseFSMCondition(transition.condition, inputNames)
    if (!condition || condition.kind === 'never') continue
    choices.push({ transition, condition })
    if (condition.kind === 'always') break
  }
  return choices
}

export function matchFSMCondition(condition: Condition, values: Record<string, 0 | 1>): boolean {
  if (condition.kind !== 'test') return condition.kind === 'always'
  return condition.clauses.every(({ name, value }) => (values[name] ?? 0) === value)
}
