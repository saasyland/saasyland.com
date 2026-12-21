import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { executeQuery } from "~/src/platform/testing/lib/query"
import { signInAs } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { LICENSE_TIER } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import { getUsersPageQuery } from "~/src/modules/user/use-cases/get-users"
import { user } from "~/src/modules/user/user.schema"

const HOLDER_ID = "01900000-0000-7000-8000-0000000000d1"
const OTHER_ID = "01900000-0000-7000-8000-0000000000d2"
const KEY = "SAASY-CORE-7F3A-91B2-44C0"

const found = async (search: string): Promise<string[]> => {
  const { rows } = await executeQuery(getUsersPageQuery({ search }))

  return rows.map(({ id }) => id)
}

beforeEach(async () => {
  await db.delete(license)
  await db.delete(user)
  await db.insert(user).values([
    { email: "holder@example.test", id: HOLDER_ID, name: "Holder" },
    { email: "other@example.test", id: OTHER_ID, name: "Other" },
  ])
  await db
    .insert(license)
    .values({ id: crypto.randomUUID(), key: KEY, polarCustomerId: "cus_holder", tier: LICENSE_TIER.CORE, userId: HOLDER_ID })
  signInAs({ role: ROLE_CODES.ADMIN })
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("the users search by licence key", () => {
  it("finds the account that holds a whole licence key, with the spaces around it trimmed", async () => {
    await expect(found(KEY)).resolves.toStrictEqual([HOLDER_ID])
    await expect(found(` ${KEY} `)).resolves.toStrictEqual([HOLDER_ID])
  })

  it("finds nobody by a part of a key", async () => {
    await expect(found(KEY.slice(0, -1))).resolves.toStrictEqual([])
  })

  it("still finds accounts by name and email", async () => {
    await expect(found("holder@")).resolves.toStrictEqual([HOLDER_ID])
    await expect(found("Other")).resolves.toStrictEqual([OTHER_ID])
  })
})
