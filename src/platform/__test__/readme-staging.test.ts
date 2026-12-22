import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { gitHubStarCount, seedDemoData, wholeGridCookies } from "~/src/platform/readme-staging"
import { present } from "~/src/platform/testing/lib/present"

import { GITHUB_REPOSITORY_API_URL } from "~/src/integrations/github/github.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { DATA_GRID_COOKIE } from "~/src/modules/_core/constants/data-grid"

import { COURSE_GRID_ID } from "~/src/presentation/components/custom/admin/courses/course-columns"
import { COURSE_COLUMN_SIZES } from "~/src/presentation/components/custom/admin/courses/courses-column-sizes"
import { ORDER_GRID_ID } from "~/src/presentation/components/custom/admin/payments/order-columns"
import { ORDER_COLUMN_SIZES } from "~/src/presentation/components/custom/admin/payments/payments-column-sizes"
import { USER_GRID_ID } from "~/src/presentation/components/custom/admin/users/user-columns"
import { USER_COLUMN_SIZES } from "~/src/presentation/components/custom/admin/users/users-column-sizes"

import { DEMO_TEST_PATH } from "~/e2e/data/demo.worker"

const BASE_URL = "http://127.0.0.1:3020"

const STARS = 448

const SEEDED = ["Demo people created over the last 56 days: 31", "Demo newsletter subscribers: 12"]

const answer = (response: Response) => {
  const fetcher = vi.fn<(url: URL | string) => Promise<Response>>(() => Promise.resolve(response))

  vi.stubGlobal("fetch", fetcher)

  return fetcher
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("README staging", () => {
  it("reads the repository's star count from GitHub", async () => {
    const fetcher = answer(Response.json({ stargazers_count: STARS }))

    await expect(gitHubStarCount()).resolves.toBe(STARS)
    expect(fetcher).toHaveBeenCalledWith(GITHUB_REPOSITORY_API_URL, expect.anything())
  })

  it("stops when GitHub does not answer with the repository", async () => {
    answer(new Response("", { status: HTTP_STATUS.NOT_FOUND }))

    await expect(gitHubStarCount()).rejects.toThrow(String(HTTP_STATUS.NOT_FOUND))
  })

  it("has the test build write the demo data and returns what it wrote", async () => {
    const fetcher = answer(Response.json({ seeded: SEEDED }))

    await expect(seedDemoData(BASE_URL)).resolves.toStrictEqual(SEEDED)

    const [firstRequest] = fetcher.mock.calls
    const [url] = present(firstRequest)

    expect(String(url)).toBe(`${BASE_URL}${DEMO_TEST_PATH}`)
  })

  it("stops when the server is not a test build", async () => {
    answer(new Response("", { status: HTTP_STATUS.NOT_FOUND }))

    await expect(seedDemoData(BASE_URL)).rejects.toThrow(`${BASE_URL} must serve a test build`)
  })

  it.each([
    { columns: COURSE_COLUMN_SIZES, grid: COURSE_GRID_ID, hidden: "kind" },
    { columns: ORDER_COLUMN_SIZES, grid: ORDER_GRID_ID, hidden: "discount" },
    { columns: USER_COLUMN_SIZES, grid: USER_GRID_ID, hidden: "emailVerified" },
  ])("hides the $hidden column of the $grid grid through the grid's own cookie", ({ columns, grid, hidden }) => {
    expect(columns).toHaveProperty(hidden)
    expect(wholeGridCookies(BASE_URL)).toContainEqual({
      name: `${DATA_GRID_COOKIE.PREFIX}${grid}`,
      url: BASE_URL,
      value: encodeURIComponent(JSON.stringify({ columnVisibility: { [hidden]: false } })),
    })
  })
})
