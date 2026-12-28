import { describe, expect, it } from "vite-plus/test"

import { ACCOUNT } from "~/src/modules/account/account.constants"
import { LICENSE } from "~/src/modules/license/license.constants"

import { signUpIntroFor } from "~/src/lib/account/sign-up-intro"

import { ROUTES } from "~/src/routes"

describe(signUpIntroFor, () => {
  it.each(Object.values(LICENSE.TIER))("gives a redirect to the licence page with the tier %s the order summary", (tier) => {
    expect(signUpIntroFor(`${ROUTES.APP.LICENSE}?${new URLSearchParams({ tier }).toString()}`)?.key).toBe(
      ACCOUNT.SIGN_UP_INTRO.ORDER_SUMMARY,
    )
  })

  it.each([undefined, ROUTES.APP.INDEX, ROUTES.APP.SETTINGS.INDEX])("has no introduction for the redirect %s", (redirect) => {
    expect(signUpIntroFor(redirect)).toBeUndefined()
  })
})
