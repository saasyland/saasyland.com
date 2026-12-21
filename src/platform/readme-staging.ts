import * as zod from "zod"

import { GITHUB_API_HEADERS, GITHUB_REPOSITORY_API_URL } from "~/src/integrations/github/github.constants"

import { DATA_GRID_COOKIE } from "~/src/modules/_core/constants/data-grid"

import { DEMO_TEST_PATH } from "~/e2e/data/demo.worker"

const HIDDEN_COLUMN = { courses: "kind", orders: "discount", users: "emailVerified" } as const

const repositorySchema = zod.object({ stargazers_count: zod.int().nonnegative() })

const demoSeedSchema = zod.object({ seeded: zod.array(zod.string()) })

interface StagedCookie {
  readonly name: string
  readonly url: string
  readonly value: string
}

export const gitHubStarCount = async (): Promise<number> => {
  const response = await fetch(GITHUB_REPOSITORY_API_URL, { headers: GITHUB_API_HEADERS })

  if (!response.ok) {
    throw new Error(`${GITHUB_REPOSITORY_API_URL} answered ${String(response.status)}`)
  }

  return repositorySchema.parse(await response.json()).stargazers_count
}

export const seedDemoData = async (baseUrl: string): Promise<readonly string[]> => {
  const response = await fetch(new URL(DEMO_TEST_PATH, baseUrl))

  if (!response.ok) {
    throw new Error(`${DEMO_TEST_PATH} answered ${String(response.status)}: ${baseUrl} must serve a test build`)
  }

  return demoSeedSchema.parse(await response.json()).seeded
}

export const wholeGridCookies = (baseUrl: string): StagedCookie[] =>
  Object.entries(HIDDEN_COLUMN).map(([grid, column]) => ({
    name: `${DATA_GRID_COOKIE.PREFIX}${grid}`,
    url: baseUrl,
    value: encodeURIComponent(JSON.stringify({ columnVisibility: { [column]: false } })),
  }))
