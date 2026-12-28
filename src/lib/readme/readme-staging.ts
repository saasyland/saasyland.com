import { GITHUB } from "~/src/integrations/github/github.constants"
import { TABLE } from "~/src/integrations/tanstack-table/table.constants"

import { readmeZodSchemas } from "~/src/modules/_core/zod/readme"

import { DEMO_TEST_PATH } from "~/e2e/data/demo"

const HIDDEN_COLUMN = { courses: "kind", orders: "discount", users: "emailVerified" } as const

export const gitHubStarCount = async (): Promise<number> => {
  const response = await fetch(`${GITHUB.API.ORIGIN}${GITHUB.API.REPOSITORY_PATH}`, { headers: GITHUB.API.HEADERS })

  if (response.ok) {
    return readmeZodSchemas.repository.parse(await response.json()).stargazers_count
  }

  throw new Error(`${GITHUB.API.ORIGIN}${GITHUB.API.REPOSITORY_PATH} answered ${response.status}`)
}

export const seedDemoData = async (baseUrl: string): Promise<readonly string[]> => {
  const response = await fetch(new URL(DEMO_TEST_PATH, baseUrl))

  if (response.ok) {
    return readmeZodSchemas.demoSeed.parse(await response.json()).seeded
  }

  throw new Error(`${DEMO_TEST_PATH} answered ${response.status}: ${baseUrl} must serve a test build`)
}

export const wholeGridCookies = (
  baseUrl: string,
): {
  readonly name: string
  readonly url: string
  readonly value: string
}[] =>
  Object.entries(HIDDEN_COLUMN).map(([grid, column]) => ({
    name: `${TABLE.COOKIE.PREFIX}${grid}`,
    url: baseUrl,
    value: encodeURIComponent(JSON.stringify({ columnVisibility: { [column]: false } })),
  }))
