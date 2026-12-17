import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { executeQuery } from "~/src/platform/testing/lib/query"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { auth } from "~/src/integrations/better-auth/auth.server"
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
  vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.ADMIN }))
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("the users search by licence key", () => {
  it("finds the account that holds a whole licence key, with the spaces around it trimmed", async () => {
    expect(await found(KEY)).toStrictEqual([HOLDER_ID])
    expect(await found(` ${KEY} `)).toStrictEqual([HOLDER_ID])
  })

  it("finds nobody by a part of a key", async () => {
    expect(await found(KEY.slice(0, -1))).toStrictEqual([])
  })

  it("still finds accounts by name and email", async () => {
    expect(await found("holder@")).toStrictEqual([HOLDER_ID])
    expect(await found("Other")).toStrictEqual([OTHER_ID])
  })
})
