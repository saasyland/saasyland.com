export const addAll = <Item>({ items, to }: { readonly items: Iterable<Item>; readonly to: Set<Item> }): void => {
  for (const item of items) {
    to.add(item)
  }
}
