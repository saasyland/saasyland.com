export const foldInSequence = async <Item, State>({
  initial,
  items,
  step,
}: {
  readonly initial: State
  readonly items: Iterable<Item>
  readonly step: (next: { readonly item: Item; readonly state: State }) => Promise<State>
}): Promise<State> => {
  let state = initial
  await Array.fromAsync(items, async (item) => {
    state = await step({ item, state })
  })

  return state
}
