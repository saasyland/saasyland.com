import { describe, expect, it } from "vite-plus/test"

import { LICENSE_TIER } from "~/src/modules/license/license.constants"

import { signUpIntroFor } from "~/src/lib/account/sign-up-intro"

import { ROUTES } from "~/src/routes"

describe("signUpIntroFor", () => {
  it.each(Object.values(LICENSE_TIER))("gives a redirect to the licence page with the tier %s the order summary", (tier) => {
    expect(signUpIntroFor(`${ROUTES.APP.LICENSE}?${new URLSearchParams({ tier }).toString()}`)?.key).toBe("orderSummary")
  })

  it.each([undefined, ROUTES.APP.INDEX, ROUTES.APP.SETTINGS.INDEX])("has no introduction for the redirect %s", (redirect) => {
    expect(signUpIntroFor(redirect)).toBeUndefined()
  })
})
