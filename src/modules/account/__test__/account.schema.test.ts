import { describe, expect, it } from "vite-plus/test"

import { foreignKeysOf, relationsOf } from "~/src/platform/testing/lib/database-schema"

import { account, accountRelations } from "~/src/modules/account/account.schema"
import { user } from "~/src/modules/user/user.schema"

describe("account schema", () => {
  it("belongs to its user and goes with it", () => {
    expect(foreignKeysOf(account)).toStrictEqual([{ columns: ["user_id"], onDelete: "cascade", parent: "user", parentColumns: ["id"] }])
    expect(relationsOf({ schema: { account, accountRelations, user }, table: "account" })).toStrictEqual(["user"])
  })
})
