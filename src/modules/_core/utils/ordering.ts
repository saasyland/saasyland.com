import { ORDERING } from "~/src/modules/_core/constants/ordering"

interface Positioned {
  readonly id: string
  readonly position: number
}

export const itemsInOrder = <Item extends Pick<Positioned, "id">>({
  ids,
  items,
}: {
  readonly ids: readonly string[]
  readonly items: readonly Item[]
}): Item[] => {
  const places = new Map(ids.map((id, index) => [id, index]))

  return items.toSorted((one, other) => (places.get(one.id) ?? ids.length) - (places.get(other.id) ?? ids.length))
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
  const item = items.find((entry) => entry.id === id)

  if (item) {
    const rest = items.filter((entry) => entry !== item)
    const start = Math.min(Math.max(position, ORDERING.FIRST_POSITION), items.length) - ORDERING.FIRST_POSITION

    return [...rest.slice(0, start), item, ...rest.slice(start)]
      .map((entry, index) => ({ entry, place: index + ORDERING.FIRST_POSITION }))
      .filter(({ entry, place }) => entry.position !== place)
      .map(({ entry, place }) => ({ id: entry.id, position: place }))
  }

  return []
}

export const nextPosition = (items: readonly Pick<Positioned, "position">[]): number =>
  Math.max(0, ...items.map((entry) => entry.position)) + ORDERING.FIRST_POSITION
