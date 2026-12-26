import { describe, expect, it } from "vite-plus/test"

import * as SCHEMAS from "~/src/integrations/drizzle-orm/drizzle.schemas"

import { relationsOf } from "~/src/lib/testing/lib/database-schema"

describe("user schema", () => {
  it("joins a user to the accounts, sessions and two-factor rows that its children's schemas declare", () => {
    expect(relationsOf({ schema: SCHEMAS, table: "user" })).toStrictEqual(["accounts", "sessions", "twoFactors"])
  })
})
