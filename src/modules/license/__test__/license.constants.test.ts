import * as contract from "@saasyland/stack/api"
import { expect, it } from "vite-plus/test"

import { LICENSE_ACTIVATION_LIMITS, LICENSE_TIER, LICENSE_TIERS } from "~/src/modules/license/license.constants"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

it("names exactly the tiers of the CLI licence API contract", () => {
  expect(LICENSE_TIER).toStrictEqual(contract.LICENSE_TIER)
  expect(LICENSE_TIERS.toSorted(codeUnitOrder)).toStrictEqual(Object.values(contract.LICENSE_TIER).toSorted(codeUnitOrder))
  expect(Object.keys(LICENSE_ACTIVATION_LIMITS).toSorted(codeUnitOrder)).toStrictEqual(
    Object.values(contract.LICENSE_TIER).toSorted(codeUnitOrder),
  )
})
