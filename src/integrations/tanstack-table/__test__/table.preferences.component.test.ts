import { describe, expect, it, vi } from "vite-plus/test"

import { dataGridPageSize } from "~/src/integrations/tanstack-table/table.preferences"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"

import { storeLayout } from "~/src/lib/testing/lib/grid-layout"

vi.mock(import("@tanstack/react-start"), async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    createIsomorphicFn: () => Object.assign(actual.createIsomorphicFn(), { server: () => actual.createIsomorphicFn() }),
  }
})

describe(dataGridPageSize, () => {
  it("reads the stored page size from the browser's cookie when a loader runs in the browser", () => {
    storeLayout({ id: "navigated", layout: { pageSize: PAGINATION.PAGE_SIZE.MAX } })

    expect(dataGridPageSize("navigated")).toBe(PAGINATION.PAGE_SIZE.MAX)
  })
})
