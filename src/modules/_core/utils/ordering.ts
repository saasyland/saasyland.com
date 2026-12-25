import { FIRST_POSITION } from "~/src/modules/_core/constants/ordering"

interface Positioned {
  readonly id: string
  readonly position: number
}

const placeItem = <Item extends Pick<Positioned, "id">>({
  id,
  items,
  position,
}: {
  readonly id: string
  readonly items: readonly Item[]
  readonly position: number
}): Item[] => {
  const item = items.find((entry) => entry.id === id)

  if (item) {
    const rest = items.filter((entry) => entry !== item)
    const index = Math.min(Math.max(position, FIRST_POSITION), items.length) - FIRST_POSITION

    return [...rest.slice(0, index), item, ...rest.slice(index)]
  }

  return [...items]
}

export const placeItems = <Item extends Pick<Positioned, "id">>({
  items,
  places,
}: {
  readonly items: readonly Item[]
  readonly places: readonly Positioned[]
}): readonly Item[] => {
  let placed = items

  for (const { id, position } of places) {
    placed = placeItem({ id, items: placed, position })
  }

  return placed
}

export const reorder = ({
  id,
  items,
  position,
}: {
  readonly id: string
  readonly items: readonly Positioned[]
  readonly position: number
}): Positioned[] => {
  if (items.some((entry) => entry.id === id)) {
    return placeItem({ id, items, position })
      .map((entry, index) => ({ entry, place: index + FIRST_POSITION }))
      .filter(({ entry, place }) => entry.position !== place)
      .map(({ entry, place }) => ({ id: entry.id, position: place }))
  }

  return []
}

export const nextPosition = (items: readonly Pick<Positioned, "position">[]): number =>
  Math.max(0, ...items.map((entry) => entry.position)) + FIRST_POSITION
