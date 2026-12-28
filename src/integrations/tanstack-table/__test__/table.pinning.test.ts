import { describe, expect, it } from "vite-plus/test"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import { narrowGridRule, pinningMinWidth } from "~/src/integrations/tanstack-table/table.pinning"

const PINNED = { end: 64, start: 220 } as const

const WIDE_TOTAL = 1200

const NARROW_TOTAL = 400

describe("the pinned columns", () => {
  it("keeps the pinned columns down to the width that leaves the others the room they need to scroll", () => {
    expect(pinningMinWidth({ ...PINNED, total: WIDE_TOTAL })).toBe(PINNED.start + PINNED.end + TABLE.MIN_SCROLL_WIDTH)
  })

  it("keeps them in a grid as wide as all its columns, which has nothing to scroll", () => {
    expect(pinningMinWidth({ ...PINNED, total: NARROW_TOTAL })).toBe(NARROW_TOTAL)
  })

  it("unpins the columns of one grid, and only that grid, while its container is narrower than their minimum width", () => {
    const rule = narrowGridRule({ gridId: "orders", minWidth: WIDE_TOTAL })

    expect(rule.startsWith(`@container grid (width < ${WIDE_TOTAL}px) {`)).toBe(true)
    expect(rule).toContain('[data-grid-id="orders"] [data-pinned] { inset-inline: auto }')
    expect(rule).toContain('[data-grid-id="orders"] td[data-pinned] { background-color: transparent; z-index: auto }')
    expect(rule).toContain(
      '[data-grid-id="orders"] :is(.grid-start-edge, .grid-end-edge) { animation: none; border-inline-width: 0; box-shadow: none }',
    )
  })
})
