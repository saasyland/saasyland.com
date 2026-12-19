import * as zod from "zod"

import { GITHUB_API_HEADERS, GITHUB_REPOSITORY_API_URL } from "~/src/integrations/github/github.constants"

import { DATA_GRID_COOKIE } from "~/src/presentation/theme/data-grid"

import type { USER_COLUMN_SIZES } from "~/src/presentation/components/custom/admin/auth-pending"
import type { COURSE_COLUMN_SIZES } from "~/src/presentation/components/custom/admin/courses-pending"
import type { COURSE_GRID_ID } from "~/src/presentation/components/custom/admin/courses/course-columns"
import type { ORDER_COLUMN_SIZES } from "~/src/presentation/components/custom/admin/payments-pending"
import type { ORDER_GRID_ID } from "~/src/presentation/components/custom/admin/payments/order-columns"
import type { USER_GRID_ID } from "~/src/presentation/components/custom/admin/users/user-columns"

import { DEMO_TEST_PATH } from "~/e2e/data/demo.worker"

interface WholeGrid<Id extends string, Column extends string> {
  readonly hidden: readonly Column[]
  readonly id: Id
}

const WHOLE_GRIDS = [
  { hidden: ["emailVerified"], id: "users" } satisfies WholeGrid<typeof USER_GRID_ID, keyof typeof USER_COLUMN_SIZES>,
  { hidden: ["kind"], id: "courses" } satisfies WholeGrid<typeof COURSE_GRID_ID, keyof typeof COURSE_COLUMN_SIZES>,
  { hidden: ["discount"], id: "orders" } satisfies WholeGrid<typeof ORDER_GRID_ID, keyof typeof ORDER_COLUMN_SIZES>,
] as const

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
  WHOLE_GRIDS.map(({ hidden, id }) => {
    const columnVisibility = Object.fromEntries(hidden.map((column) => [column, false]))

    return { name: `${DATA_GRID_COOKIE.PREFIX}${id}`, url: baseUrl, value: encodeURIComponent(JSON.stringify({ columnVisibility })) }
  })
