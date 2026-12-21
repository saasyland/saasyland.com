import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"

import { expect, test } from "~/e2e/fixtures/auth"
import { startedCheckouts } from "~/e2e/fixtures/license"
import { checkoutOverlay } from "~/e2e/fixtures/polar-checkout"
import { signUpAndVerify } from "~/e2e/fixtures/sign-up"
import { ROUTES } from "~/src/routes"

const REFERRAL_ID = "e2e-referral"

test("a buyer whose visit through an affiliate link left Affonso's referral cookie carries the referral into the Polar checkout's metadata", async ({
  appPage,
  authPage,
  context,
  origin,
  page,
  request,
}) => {
  const { userId } = await signUpAndVerify({ authPage, page, request })
  await context.addCookies([{ name: AFFONSO.REFERRAL_COOKIE, url: origin, value: REFERRAL_ID }])

  await appPage.open(ROUTES.APP.LICENSE)
  await page.getByRole("button", { exact: true, name: "Get Core" }).click()
  await expect(checkoutOverlay(page)).toBeAttached()

  const [checkout] = await startedCheckouts({ customer: userId, request })
  expect(checkout?.metadata).toMatchObject({ [AFFONSO.METADATA_KEY]: REFERRAL_ID })
})
