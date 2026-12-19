import { afterEach, describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { gitHubStarCount, seedDemoData, wholeGridCookies } from "~/src/platform/readme-staging"

import { GITHUB_REPOSITORY_API_URL } from "~/src/integrations/github/github.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { DATA_GRID_COOKIE } from "~/src/presentation/theme/data-grid"

import { COURSE_GRID_ID } from "~/src/presentation/components/custom/admin/courses/course-columns"
import { ORDER_GRID_ID } from "~/src/presentation/components/custom/admin/payments/order-columns"
import { USER_GRID_ID } from "~/src/presentation/components/custom/admin/users/user-columns"

import { DEMO_TEST_PATH } from "~/e2e/data/demo.worker"

const BASE_URL = "http://127.0.0.1:3020"

const STARS = 448

const SEEDED = ["Demo people created over the last 56 days: 31", "Demo newsletter subscribers: 12"]

const preferencesSchema = zod.object({ columnVisibility: zod.record(zod.string(), zod.boolean()) })

const answer = (response: Response) => {
  const fetcher = vi.fn((_url: URL | string) => Promise.resolve(response))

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
    expect(String(fetcher.mock.calls[0]?.[0])).toBe(`${BASE_URL}${DEMO_TEST_PATH}`)
  })

  it("stops when the server is not a test build", async () => {
    answer(new Response("", { status: HTTP_STATUS.NOT_FOUND }))

    await expect(seedDemoData(BASE_URL)).rejects.toThrow(`${BASE_URL} must serve a test build`)
  })

  it("hides one column in each of the users, courses and orders grids through the grid's own preference cookie", () => {
    const cookies = wholeGridCookies(BASE_URL)
    const hidden = Object.fromEntries(
      cookies.map(({ name, value }) => [name, preferencesSchema.parse(JSON.parse(decodeURIComponent(value))).columnVisibility]),
    )

    expect(cookies.every(({ url }) => url === BASE_URL)).toBe(true)
    expect(hidden).toStrictEqual({
      [`${DATA_GRID_COOKIE.PREFIX}${COURSE_GRID_ID}`]: { kind: false },
      [`${DATA_GRID_COOKIE.PREFIX}${ORDER_GRID_ID}`]: { discount: false },
      [`${DATA_GRID_COOKIE.PREFIX}${USER_GRID_ID}`]: { emailVerified: false },
    })
  })
})
