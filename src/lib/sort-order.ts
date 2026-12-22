const BEFORE = -1

export const codeUnitOrder: Intl.Collator["compare"] = (left, right) => {
  if (left < right) {
    return BEFORE
  }

  return Number(left > right)
}

export const firstDifference = (...differences: readonly number[]): number => differences.find((difference) => difference !== 0) ?? 0
