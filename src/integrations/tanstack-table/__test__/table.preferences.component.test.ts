import { afterEach, expect, it, vi } from "vite-plus/test"

import { dataGridPageSize } from "~/src/integrations/tanstack-table/table.preferences"

import { DATA_GRID_COOKIE } from "~/src/modules/_core/constants/data-grid"
import { MAX_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"

vi.mock(import("@tanstack/react-start"), async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    createIsomorphicFn: () => Object.assign(actual.createIsomorphicFn(), { server: () => actual.createIsomorphicFn() }),
  }
})

const COOKIE = `${DATA_GRID_COOKIE.PREFIX}navigated`

afterEach(() => {
  document.cookie = `${COOKIE}=; Max-Age=0; Path=/`
})

it("reads the stored page size from the browser's cookie when a loader runs in the browser", () => {
  document.cookie = `${COOKIE}=${encodeURIComponent(JSON.stringify({ pageSize: MAX_PAGE_SIZE }))}; Path=/`

  expect(dataGridPageSize("navigated")).toBe(MAX_PAGE_SIZE)
})
