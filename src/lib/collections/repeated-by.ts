export const repeatedBy = <TItem>({ items, key }: { readonly items: readonly TItem[]; readonly key: (item: TItem) => string }): TItem[] =>
  [...Map.groupBy(items, key).values()].flatMap((same) => same.slice(1))
