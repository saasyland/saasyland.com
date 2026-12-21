import { describe, expect, it } from "vite-plus/test"

import { foreignKeysOf, relationsOf } from "~/src/platform/testing/lib/database-schema"

import { twoFactor, twoFactorRelations } from "~/src/modules/two-factor/two-factor.schema"
import { user } from "~/src/modules/user/user.schema"

describe("two-factor schema", () => {
  it("belongs to its user and goes with it", () => {
    expect(foreignKeysOf(twoFactor)).toStrictEqual([{ columns: ["user_id"], onDelete: "cascade", parent: "user", parentColumns: ["id"] }])
    expect(relationsOf({ schema: { twoFactor, twoFactorRelations, user }, table: "twoFactor" })).toStrictEqual(["user"])
  })
})
