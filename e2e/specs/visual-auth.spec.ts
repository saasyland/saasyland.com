import * as zod from "zod"

import { ROUTES } from "~/src/routes"
import { TEST_ACCOUNTS } from "~/e2e/data/accounts"
import { TEST_BUYER_ORDERS, TEST_REVENUE_ORDERS } from "~/e2e/data/payments"
import { APP_MATRIX, visualName } from "~/e2e/data/visual"
import { expect, test } from "~/e2e/fixtures/auth"
import { expectRegion, expectScreen, openForScreenshots } from "~/e2e/fixtures/visual"

const [admin, customer] = TEST_ACCOUNTS

const SIGN_IN_PAGE = /\/auth\/sign-in/u

const CHART_DAYS_HIDDEN = "e2e/fixtures/visual-chart-days.css"

const ADMIN_SCREENS = [
  { name: "admin-dashboard", path: ROUTES.ADMIN.INDEX, stylePath: [CHART_DAYS_HIDDEN] },
  { name: "admin-settings", path: ROUTES.ADMIN.SETTINGS, stylePath: [] },
] as const

const datedSchema = zod.object({ dated: zod.number() })

for (const target of APP_MATRIX) {
  const { locale, viewport } = target

  test(`the header of a signed-in visitor in ${locale} at ${String(viewport.width)}px matches its approved screenshot`, async ({
    authPage,
    page,
  }) => {
    await authPage.signIn(customer.email)
    await expect(page).not.toHaveURL(SIGN_IN_PAGE)
    await openForScreenshots({ page, visit: { locale, path: ROUTES.HOME, viewport } })

    await expectRegion({ page, region: page.getByRole("banner"), name: visualName({ locale, target: "header-signed-in", viewport }) })
  })

  test(`the admin dashboard and settings in ${locale} at ${String(viewport.width)}px match their approved screenshots`, async ({
    authPage,
    page,
    request,
  }) => {
    await authPage.signIn(admin.email)
    await expect(page).not.toHaveURL(SIGN_IN_PAGE)
    const dated = await request.get("/__test/orders/date-from-now")
    expect(dated.ok()).toBe(true)
    expect(datedSchema.parse(await dated.json())).toStrictEqual({ dated: TEST_REVENUE_ORDERS.length + TEST_BUYER_ORDERS.length })

    for (const { name, path, stylePath } of ADMIN_SCREENS) {
      await openForScreenshots({ page, visit: { locale, path, viewport } })
      await expectScreen({ page, name: visualName({ locale, target: name, viewport }), stylePath })
    }
  })
}
