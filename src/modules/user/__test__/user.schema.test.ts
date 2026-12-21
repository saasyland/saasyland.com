import { createTableRelationsHelpers, extractTablesRelationalConfig } from "drizzle-orm"
import { describe, expect, it } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"

import * as SCHEMAS from "~/src/integrations/drizzle-orm/drizzle.schemas"

import { user } from "~/src/modules/user/user.schema"

import { codeUnitOrder } from "~/src/lib/sort-order"

describe("user schema", () => {
  it("stamps every update", () => {
    const onUpdate = user.updatedAt.onUpdateFn

    expect(onUpdate).toBeDefined()
    expect(onUpdate?.()).toBeInstanceOf(Date)
  })

  it("joins a user to the accounts, sessions and two-factor rows that its children's schemas declare", () => {
    const { tables } = extractTablesRelationalConfig(SCHEMAS, createTableRelationsHelpers)

    expect(Object.keys(present(tables["user"]?.relations)).toSorted(codeUnitOrder)).toStrictEqual(["accounts", "sessions", "twoFactors"])
  })
})
