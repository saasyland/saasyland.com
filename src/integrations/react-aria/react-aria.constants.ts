export const FOCUS_STRATEGY = { FIRST: "first" } as const

const LAYER = "react-aria"

const RULE = "[data-react-aria-pressable]{touch-action:pan-x pan-y pinch-zoom;}"

export const PRESS_STYLE = {
  css: `@layer ${LAYER}{${RULE}}`,
  id: "react-aria-pressable-style",
  layer: LAYER,
  rule: RULE,
} as const
