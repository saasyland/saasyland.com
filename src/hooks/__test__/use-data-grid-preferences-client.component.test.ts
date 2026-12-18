import type * as ReactStart from "@tanstack/react-start"
import { afterEach, expect, it, vi } from "vite-plus/test"

import { MAX_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"

import { dataGridPageSize } from "~/src/hooks/use-data-grid-preferences"

import { DATA_GRID_COOKIE } from "~/src/presentation/theme/data-grid"

vi.mock("@tanstack/react-start", async (importOriginal) => ({
  ...(await importOriginal<typeof ReactStart>()),
  createIsomorphicFn: () => ({ server: (_server: unknown) => ({ client: <TFunction>(client: TFunction) => client }) }),
}))

const COOKIE = `${DATA_GRID_COOKIE.PREFIX}navigated`

afterEach(() => {
  document.cookie = `${COOKIE}=; Max-Age=0; Path=/`
})

it("reads the stored page size from the browser's cookie when a loader runs in the browser", () => {
  document.cookie = `${COOKIE}=${encodeURIComponent(JSON.stringify({ pageSize: MAX_PAGE_SIZE }))}; Path=/`

  expect(dataGridPageSize("navigated")).toBe(MAX_PAGE_SIZE)
})
