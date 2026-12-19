const BEFORE = -1

type Comparator<Value> = NonNullable<Parameters<Value[]["toSorted"]>[0]>

export const codeUnitOrder: Comparator<string> = (left, right) => {
  if (left < right) {
    return BEFORE
  }

  return Number(left > right)
}

export const firstDifference = (...differences: readonly number[]): number => differences.find((difference) => difference !== 0) ?? 0
