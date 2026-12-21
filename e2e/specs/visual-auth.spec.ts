import { readFileSync } from "node:fs"
import * as zod from "zod"

import { TEST_ADMIN, TEST_CUSTOMER } from "~/e2e/data/accounts"
import { TEST_BUYER_ORDERS, TEST_REVENUE_ORDERS } from "~/e2e/data/payments"
import { APP_MATRIX, visualName } from "~/e2e/data/visual"
import { expect, test } from "~/e2e/fixtures/auth"
import { expectRegion, expectScreen, openForScreenshots } from "~/e2e/fixtures/visual"
import { ROUTES } from "~/src/routes"

const SIGN_IN_PAGE = /\/auth\/sign-in/u

const CHART_DAYS_HIDDEN = "e2e/fixtures/visual-chart-days.css"

const ADMIN_SCREENS = [
  { name: "admin-dashboard", path: ROUTES.ADMIN.INDEX, stylePath: [CHART_DAYS_HIDDEN] },
  { name: "admin-settings", path: ROUTES.ADMIN.SETTINGS, stylePath: [] },
] as const

const datedSchema = zod.object({ dated: zod.number() })

const createDialogSchema = zod.object({ title: zod.string() })

const usersMessagesSchema = zod.object({ actions: zod.object({ addUser: zod.string(), createDialog: createDialogSchema }) })

for (const target of APP_MATRIX) {
  const { locale, viewport } = target

  test(`the header of a signed-in visitor in ${locale} at ${String(viewport.width)}px matches its approved screenshot`, async ({
    authPage,
    page,
  }) => {
    await authPage.signIn(TEST_CUSTOMER.email)
    await expect(page).not.toHaveURL(SIGN_IN_PAGE)
    await openForScreenshots({ page, visit: { locale, path: ROUTES.HOME, viewport } })

    await expectRegion({ name: visualName({ locale, target: "header-signed-in", viewport }), page, region: page.getByRole("banner") })
  })

  test(`the admin dashboard and settings in ${locale} at ${String(viewport.width)}px match their approved screenshots`, async ({
    authPage,
    page,
    request,
  }) => {
    await authPage.signIn(TEST_ADMIN.email)
    await expect(page).not.toHaveURL(SIGN_IN_PAGE)
    const dated = await request.get("/__test/orders/date-from-now")
    expect(dated.ok()).toBe(true)
    expect(datedSchema.parse(await dated.json())).toStrictEqual({ dated: TEST_REVENUE_ORDERS.length + TEST_BUYER_ORDERS.length })

    for (const { name, path, stylePath } of ADMIN_SCREENS) {
      await openForScreenshots({ page, visit: { locale, path, viewport } })
      await expectScreen({ name: visualName({ locale, target: name, viewport }), page, stylePath })
    }
  })

  test(`the dialog that adds a user in ${locale} at ${String(viewport.width)}px matches its approved screenshot`, async ({
    authPage,
    page,
  }) => {
    const { actions } = usersMessagesSchema.parse(JSON.parse(readFileSync(`messages/${locale}/pages.admin.users.json`, "utf8")))
    await authPage.signIn(TEST_ADMIN.email)
    await expect(page).not.toHaveURL(SIGN_IN_PAGE)
    await openForScreenshots({ page, visit: { locale, path: ROUTES.ADMIN.USERS.ALL, viewport } })
    await page.getByRole("button", { exact: true, name: actions.addUser }).click()
    const content = page
      .locator("[data-slot=dialog-content]")
      .filter({ has: page.getByRole("dialog", { name: actions.createDialog.title }) })
    await expect(content).not.toHaveAttribute("data-entering")

    await expectRegion({ name: visualName({ locale, target: "admin-add-user-dialog", viewport }), page, region: content })
  })
}
