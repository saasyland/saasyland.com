export const omit = <TObject extends object, TKey extends keyof TObject>({
  keys,
  object,
}: {
  readonly keys: readonly TKey[]
  readonly object: TObject
}): Omit<TObject, TKey> => {
  const copy = { ...object }

  for (const key of keys) {
    Reflect.deleteProperty(copy, key)
  }

  return copy
}
