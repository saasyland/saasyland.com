const BEFORE = -1

type Comparator<Value> = (left: Value, right: Value) => number

export const codeUnitOrder: Comparator<string> = (left, right) => {
  if (left < right) {
    return BEFORE
  }

  return Number(left > right)
}

export const firstDifference = (...differences: readonly number[]): number => differences.find((difference) => difference !== 0) ?? 0
