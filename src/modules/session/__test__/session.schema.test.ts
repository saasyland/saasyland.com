import { describe, expect, it } from "vite-plus/test"

import { foreignKeysOf, relationsOf } from "~/src/platform/testing/lib/database-schema"

import { session, sessionRelations } from "~/src/modules/session/session.schema"
import { user } from "~/src/modules/user/user.schema"

describe("session schema", () => {
  it("belongs to its user and goes with it", () => {
    expect(foreignKeysOf(session)).toStrictEqual([{ columns: ["user_id"], onDelete: "cascade", parent: "user", parentColumns: ["id"] }])
    expect(relationsOf({ schema: { session, sessionRelations, user }, table: "session" })).toStrictEqual(["user"])
  })
})
