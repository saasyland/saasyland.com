const foldFrom = async <Item, State>({
  items,
  state,
  step,
}: {
  readonly items: Iterator<Item>
  readonly state: State
  readonly step: (state: State, item: Item) => Promise<State> | State
}): Promise<State> => {
  const next = items.next()

  if (next.done === true) {
    return state
  }

  return foldFrom({ items, state: await step(state, next.value), step })
}

export const foldInSequence = <Item, State>({
  initial,
  items,
  step,
}: {
  readonly initial: State
  readonly items: Iterable<Item>
  readonly step: (state: State, item: Item) => Promise<State> | State
}): Promise<State> => foldFrom({ items: items[Symbol.iterator](), state: initial, step })

export const mapInSequence = <Item, Result>({
  items,
  run,
}: {
  readonly items: Iterable<Item>
  readonly run: (item: Item) => Promise<Result>
}): Promise<Result[]> =>
  foldInSequence<Item, Result[]>({ initial: [], items, step: async (results, item) => [...results, await run(item)] })
