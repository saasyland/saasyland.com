import { DATA_GRID_MIN_SCROLL_WIDTH } from "~/src/presentation/theme/layout"

export const pinningMinWidth = ({ end, start, total }: { readonly end: number; readonly start: number; readonly total: number }): number =>
  Math.min(total, start + end + DATA_GRID_MIN_SCROLL_WIDTH)
