export interface SOPLiteral {
  varIndex: number
  inverted: boolean
}

type ParsedSOP = { terms: SOPLiteral[][]; error?: never } | { terms?: never; error: string }

/** An empty product is 1, and an empty sum is 0. */
export function parseSOP(expression: string, variableNames: string[]): ParsedSOP {
  const names = variableNames.map((name) => name.toUpperCase())
  if (new Set(names).size !== names.length) return { error: 'Each variable needs a unique name.' }
  const terms: SOPLiteral[][] = []

  for (const rawTerm of expression.toUpperCase().split('+')) {
    const term = rawTerm.trim()
    if (!term) return { error: 'Enter a product term on each side of +.' }
    if (term === '0') continue
    if (term === '1') {
      terms.push([])
      continue
    }

    const literals = new Map<number, boolean>()
    let contradictory = false
    for (const chunk of term.split(/\s*·\s*|\s+/)) {
      const exact = names.indexOf(chunk.replace(/'$/, ''))
      const tokens = exact >= 0 ? [chunk] : chunk.match(/[A-Z]'?/g) ?? []
      if (!tokens.length || tokens.join('') !== chunk) {
        return { error: `Invalid product term: ${term}.` }
      }
      for (const token of tokens) {
        const inverted = token.endsWith("'")
        const name = inverted ? token.slice(0, -1) : token
        const varIndex = names.indexOf(name)
        if (varIndex < 0) return { error: `Unknown variable: ${name}.` }
        if (literals.has(varIndex) && literals.get(varIndex) !== inverted) contradictory = true
        literals.set(varIndex, inverted)
      }
    }
    if (!contradictory) terms.push(Array.from(literals, ([varIndex, inverted]) => ({ varIndex, inverted })))
  }

  return { terms: terms.some((term) => term.length === 0) ? [[]] : terms }
}
