import { DATA_GRID_MIN_SCROLL_WIDTH } from "~/src/modules/_core/constants/data-grid"

export const pinningMinWidth = ({ end, start, total }: { readonly end: number; readonly start: number; readonly total: number }): number =>
  Math.min(total, start + end + DATA_GRID_MIN_SCROLL_WIDTH)

export const narrowGridRule = ({ gridId, minWidth }: { readonly gridId: string; readonly minWidth: number }): string => {
  const grid = `[data-grid-id="${gridId}"]`

  return `@container grid (width < ${String(minWidth)}px) { ${grid} [data-pinned] { inset-inline: auto } ${grid} td[data-pinned] { background-color: transparent; z-index: auto } ${grid} :is(.grid-start-edge, .grid-end-edge) { animation: none; border-inline-width: 0; box-shadow: none } }`
}
