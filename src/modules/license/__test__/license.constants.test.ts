import * as contract from "@saasyland/stack/api"
import { describe, expect, it } from "vite-plus/test"

import { LICENSE } from "~/src/modules/license/license.constants"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

describe("the licence tiers", () => {
  it("names exactly the tiers of the CLI licence API contract", () => {
    expect(LICENSE.TIER).toStrictEqual(contract.LICENSE_TIER)
    expect(LICENSE.TIERS.toSorted(codeUnitOrder)).toStrictEqual(Object.values(contract.LICENSE_TIER).toSorted(codeUnitOrder))
    expect(Object.keys(LICENSE.ACTIVATION_LIMITS).toSorted(codeUnitOrder)).toStrictEqual(
      Object.values(contract.LICENSE_TIER).toSorted(codeUnitOrder),
    )
  })
})
