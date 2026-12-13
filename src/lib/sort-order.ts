const BEFORE = -1

export const codeUnitOrder = (left: string, right: string): number => {
  if (left < right) {
    return BEFORE
  }

  return Number(left > right)
}

export const firstDifference = (...differences: readonly number[]): number => differences.find((difference) => difference !== 0) ?? 0
