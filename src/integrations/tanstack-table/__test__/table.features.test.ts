import type { FeatureSlotPrereqs } from "@tanstack/react-table"
import { describe, expect, it } from "vite-plus/test"

import { dataGridFeatures } from "~/src/integrations/tanstack-table/table.features"

const { dateInRange, numberInRange } = dataGridFeatures.filterFns

describe("data grid range filters", () => {
  it("drops a range without bounds", () => {
    expect(numberInRange.autoRemove?.({})).toBe(true)
    expect(numberInRange.autoRemove?.({ max: 1 })).toBe(false)
    expect(numberInRange.autoRemove?.({ min: 1 })).toBe(false)
    expect(dateInRange.autoRemove?.({})).toBe(true)
    expect(dateInRange.autoRemove?.({ to: 1 })).toBe(false)
    expect(dateInRange.autoRemove?.({ from: 1 })).toBe(false)
  })
})

const PREREQUISITES = {
  columnResizingFeature: "columnSizingFeature",
  filterFns: "columnFilteringFeature",
  filteredRowModel: "columnFilteringFeature",
  globalFilteringFeature: "columnFilteringFeature",
  paginatedRowModel: "rowPaginationFeature",
  sortFns: "rowSortingFeature",
  sortedRowModel: "rowSortingFeature",
} as const satisfies Partial<FeatureSlotPrereqs>

describe("data grid features", () => {
  it.each(Object.entries(PREREQUISITES))("registers %s after %s, which it needs, as TanStack Table asks", (slot, prerequisite) => {
    const registered = Object.keys(dataGridFeatures)

    expect(registered.indexOf(prerequisite)).toBeGreaterThanOrEqual(0)
    expect(registered.indexOf(prerequisite)).toBeLessThan(registered.indexOf(slot))
  })
})
