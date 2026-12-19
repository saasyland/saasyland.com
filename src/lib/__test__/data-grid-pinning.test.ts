import { expect, it } from "vite-plus/test"

import { DATA_GRID_MIN_SCROLL_WIDTH } from "~/src/presentation/theme/layout"

import { pinningMinWidth } from "~/src/lib/data-grid-pinning"

const PINNED = { end: 64, start: 220 } as const

const WIDE_TOTAL = 1200

const NARROW_TOTAL = 400

it("keeps the pinned columns down to the width that leaves the others the room they need to scroll", () => {
  expect(pinningMinWidth({ ...PINNED, total: WIDE_TOTAL })).toBe(PINNED.start + PINNED.end + DATA_GRID_MIN_SCROLL_WIDTH)
})

it("keeps them in a grid as wide as all its columns, which has nothing to scroll", () => {
  expect(pinningMinWidth({ ...PINNED, total: NARROW_TOTAL })).toBe(NARROW_TOTAL)
})
