export const loadOnce = <TValue>({
  cache,
  load,
  name,
}: {
  cache: Map<string, Promise<TValue>>
  load: () => Promise<TValue>
  name: string
}): Promise<TValue> => {
  const pending = cache.get(name) ?? load()
  cache.set(name, pending)

  return pending
}
