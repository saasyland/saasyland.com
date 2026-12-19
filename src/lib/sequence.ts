const foldFrom = async <Item, State>({
  items,
  state,
  step,
}: {
  readonly items: Iterator<Item>
  readonly state: State
  readonly step: (next: { readonly item: Item; readonly state: State }) => Promise<State> | State
}): Promise<State> => {
  const next = items.next()

  if (next.done === true) {
    return state
  }

  return foldFrom({ items, state: await step({ item: next.value, state }), step })
}

export const foldInSequence = <Item, State>({
  initial,
  items,
  step,
}: {
  readonly initial: State
  readonly items: Iterable<Item>
  readonly step: (next: { readonly item: Item; readonly state: State }) => Promise<State> | State
}): Promise<State> => foldFrom({ items: items[Symbol.iterator](), state: initial, step })

export const mapInSequence = <Item, Result>({
  items,
  run,
}: {
  readonly items: Iterable<Item>
  readonly run: (item: Item) => Promise<Result>
}): Promise<Result[]> =>
  foldInSequence<Item, Result[]>({ initial: [], items, step: async ({ item, state }) => [...state, await run(item)] })
