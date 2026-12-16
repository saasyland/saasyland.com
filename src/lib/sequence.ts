const foldFrom = async <Item, State>(
  items: Iterator<Item>,
  state: State,
  step: (state: State, item: Item) => Promise<State> | State,
): Promise<State> => {
  const next = items.next()

  if (next.done === true) {
    return state
  }

  return foldFrom(items, await step(state, next.value), step)
}

export const foldInSequence = <Item, State>(
  items: Iterable<Item>,
  initial: State,
  step: (state: State, item: Item) => Promise<State> | State,
): Promise<State> => foldFrom(items[Symbol.iterator](), initial, step)

export const mapInSequence = <Item, Result>(items: Iterable<Item>, run: (item: Item) => Promise<Result>): Promise<Result[]> =>
  foldInSequence<Item, Result[]>(items, [], async (results, item) => [...results, await run(item)])
