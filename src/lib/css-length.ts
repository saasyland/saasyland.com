const PIXELS = "px"

interface CssLengthOptions {
  readonly element: Element
  readonly property: "scrollMarginTop" | "scrollPaddingTop"
}

export const cssLength = ({ element, property }: CssLengthOptions): number =>
  Number(getComputedStyle(element)[property].replace(PIXELS, ""))
