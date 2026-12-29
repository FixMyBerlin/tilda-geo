import type { ConditionCategoryRule } from './types'

/** Parse `['match', ['get', 'condition_category_primary'], tokens, color, ..., fallback]`. */
export const parseConditionCategoryMatch = (expression: unknown) => {
  if (!Array.isArray(expression) || expression[0] !== 'match') {
    throw new Error('Expected MapLibre match expression')
  }

  const branches = expression.slice(2, -1)
  const rules: ConditionCategoryRule[] = []
  for (let i = 0; i < branches.length; i += 2) {
    const color = String(branches[i + 1])
    for (const token of [branches[i]].flat()) rules.push({ token: String(token), color })
  }

  return { rules, fallback: String(expression.at(-1)) }
}
