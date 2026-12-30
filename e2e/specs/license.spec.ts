import type { Page } from "@playwright/test"
import { API_ENDPOINT, API_ERROR } from "@saasyland/stack/api"
import assert from "node:assert/strict"

import { POLAR_DASHBOARD_HOSTS } from "~/src/integrations/polar/polar.boot"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { HTTP } from "~/src/modules/_core/constants/http"
import { SETTINGS } from "~/src/modules/_core/constants/settings"
import { LICENSE_TEST_PRICES, testRegionalPrice } from "~/src/modules/license/__test__/fixtures/polar-product"
import { LICENSE } from "~/src/modules/license/license.constants"
import { SESSION } from "~/src/modules/session/session.constants"

import { TEST_CUSTOMER, TEST_PASSWORD } from "~/e2e/data/accounts"
import { TEST_LICENSE, TEST_LICENSED_ACCOUNT, TEST_UNLICENSED_ORDER } from "~/e2e/data/licenses"
import { TEST_POLAR } from "~/e2e/data/polar-settings"
import { PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { expectAccessibleInEveryColorScheme } from "~/e2e/fixtures/accessibility"
import { clientHeaders } from "~/e2e/fixtures/address"
import { expect, signInAsAdmin, signInThroughTheApi, test } from "~/e2e/fixtures/auth"
import { signUpVerifiedBuyer } from "~/e2e/fixtures/buyer"
import { cardTitled } from "~/e2e/fixtures/cards"
import { CLI_ACTIVATION, machineConnection, sendToApi } from "~/e2e/fixtures/cli-api"
import { expectChangeEmailConfirmation, expectVerificationEmail } from "~/e2e/fixtures/emails"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { buyLicense, cutOffPolar, polarCustomerEmail, showLicenseKey } from "~/e2e/fixtures/license"
import { expectPurchaseConfirmation } from "~/e2e/fixtures/license-emails"
import type { AuthPage } from "~/e2e/pages/auth-page"
import { APP_NAVIGATION_WAIT_UNTIL, BasePage } from "~/e2e/pages/base-page"
import licenseMessages from "~/messages/en-US/pages.license.json" with { type: "json" }
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const BROWSER_TIMEZONE = "Asia/Tokyo"
const REGIONAL_COUNTRY = "IN"
const KEPT_MACHINE = "Kept laptop"
const FREED_MACHINE = "Old desktop"
const PREFERENCES = `${ROUTES.APP.SETTINGS.INDEX}?tab=${SETTINGS.TAB.PREFERENCES}`

const timeZoneField = (page: Page) => page.getByRole("combobox", { exact: true, name: "Time zone" })

const saveAndWait = async (page: Page): Promise<void> => {
  await page.getByRole("button", { exact: true, name: "Save preferences" }).click()
  await expect(page.getByText("Preferences saved.", { exact: true })).toBeVisible()
}

const activation = (page: Page) => page.getByRole("row").filter({ hasText: TEST_LICENSE.activation.label })

const appNavigation = (page: Page) => page.getByRole("navigation", { exact: true, name: "App navigation" })

const signInToLicence = async ({
  authPage,
  email,
  page,
}: {
  readonly authPage: AuthPage
  readonly email: string
  readonly page: Page
}): Promise<void> => {
  await authPage.emailField().fill(email)
  await authPage.passwordField().fill(TEST_PASSWORD)
  await authPage.signInSubmitButton().click()
  await expect(page).toHaveURL(ROUTES.APP.INDEX)
  await authPage.waitForAppReady()
  await appNavigation(page).getByRole("link", { exact: true, name: "Licence" }).click()
  await expect(page).toHaveURL(ROUTES.APP.LICENSE)
  await authPage.waitForAppReady()
}

const expectOnlyTheCustomersData = async (page: Page): Promise<void> => {
  await expect(page.getByRole("heading", { exact: true, name: "Get your licence" })).toBeVisible()
  await expect(page.getByText(TEST_CUSTOMER.email, { exact: true })).toBeVisible()
  await expect(page.getByText(TEST_LICENSE.key, { exact: true })).toHaveCount(0)
  await expect(page.getByText(TEST_LICENSED_ACCOUNT.email, { exact: true })).toHaveCount(0)
}

test("customer opens the licence from the app navigation in English and Polish", async ({ appPage, authPage, page }, testInfo) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await authPage.signIn(TEST_CUSTOMER.email)
  await expect(page).toHaveURL(/\/app\/?$/u)
  await appPage.waitForAppReady()
  await waitForHydration(page.getByRole("main"))

  await test.step("open the licence from the navigation and go back to the overview", async () => {
    const navigation = appNavigation(page)
    await navigation.getByRole("link", { exact: true, name: "Licence" }).click()
    await expect(page).toHaveURL(/\/app\/license$/u)
    await expect(navigation.getByRole("link", { exact: true, name: "Licence" })).toHaveAttribute("aria-current", "page")
    await expect(page.getByRole("heading", { exact: true, level: 1, name: "Licence" })).toBeVisible()
    await expect(page.getByRole("button", { exact: true, name: "Get Core" })).toBeVisible()
    await page.screenshot({ animations: "disabled", fullPage: true, path: testInfo.outputPath("app-license-desktop.png") })

    await navigation.getByRole("link", { exact: true, name: "Overview" }).click()
    await expect(page).toHaveURL(/\/app\/?$/u)
    await expect(navigation.getByRole("link", { exact: true, name: "Overview" })).toHaveAttribute("aria-current", "page")
  })

  await test.step("open it from the Polish navigation", async () => {
    await appPage.open("/pl-PL/app")
    await waitForHydration(page.getByRole("main"))
    const navigation = page.getByRole("navigation", { exact: true, name: "Nawigacja aplikacji" })
    await navigation.getByRole("link", { exact: true, name: "Licencja" }).click()
    await expect(page).toHaveURL(/\/pl-PL\/app\/license$/u)
    await expect(navigation.getByRole("link", { exact: true, name: "Licencja" })).toHaveAttribute("aria-current", "page")
    await expect(page.getByRole("heading", { exact: true, level: 1, name: "Licencja" })).toBeVisible()
    await page.screenshot({ animations: "disabled", fullPage: true, path: testInfo.outputPath("app-license-polish.png") })
  })

  expect(errors).toStrictEqual([])
})

test("customer opens the licence from the mobile app sidebar and signing out protects it", async ({
  appPage,
  authPage,
  page,
}, testInfo) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.setViewportSize(PHONE_VIEWPORT)
  await authPage.signIn(TEST_CUSTOMER.email)
  await expect(page).toHaveURL(/\/app\/?$/u)
  await appPage.waitForAppReady()

  const sidebar = page.getByRole("dialog", { exact: true, name: "Sidebar" })
  const trigger = page.getByRole("button", { exact: true, name: "Toggle Sidebar" })

  await test.step("open the licence from the sidebar, which closes, on a page that fits the phone", async () => {
    await trigger.click()
    await expect(sidebar).toBeVisible()
    await sidebar.getByRole("link", { exact: true, name: "Licence" }).click()
    await expect(page).toHaveURL(/\/app\/license$/u)
    await expect(sidebar).toBeHidden()
    await expect(page.getByRole("heading", { exact: true, level: 1, name: "Licence" })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.screenshot({ animations: "disabled", fullPage: true, path: testInfo.outputPath("app-license-mobile.png") })
  })

  await test.step("sign out from the sidebar, after which the licence page asks to sign in", async () => {
    await trigger.click()
    await sidebar.getByRole("button", { exact: true, name: "Sign out" }).click()
    await expect(page).toHaveURL(/\/auth\/sign-in$/u)
    await appPage.waitForAppReady()
    await page.goto(ROUTES.APP.LICENSE, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(page).toHaveURL(`/auth/sign-in?redirect=${encodeURIComponent("/app/license")}`)
    await appPage.waitForAppReady()
    await expect(authPage.signInSubmitButton()).toBeEnabled()
  })

  expect(errors).toStrictEqual([])
})

test("admin finds a paid licence order without a licence on the dashboard, linked to the order in Polar", async ({ page }) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await signInAsAdmin(page)

  const heading = page.getByRole("heading", { exact: true, level: 2, name: "Paid orders without a licence" })
  const panel = page.locator("[data-slot=card]").filter({ has: heading })
  const orderLink = page.getByRole("link", { exact: true, name: `Open order ${TEST_UNLICENSED_ORDER.id} in Polar` })
  const link = panel.locator(orderLink)
  await expect(link).toHaveAttribute(
    "href",
    `https://${POLAR_DASHBOARD_HOSTS[TEST_POLAR.POLAR_SERVER]}/dashboard/${POLAR.ORGANIZATION_SLUG}/sales/${TEST_UNLICENSED_ORDER.id}`,
  )
  await expect(link).toHaveAttribute("target", "_blank")
  const row = panel.getByRole("listitem").filter({ has: orderLink })
  await expect(row).toContainText(TEST_UNLICENSED_ORDER.customerId)
  await expect(row).toContainText(
    new Intl.NumberFormat(I18N.DEFAULT_LOCALE, { currency: DEFAULT_CURRENCY.CODE, style: "currency" }).format(
      LICENSE_TEST_PRICES[TEST_UNLICENSED_ORDER.tier],
    ),
  )
  expect(errors).toStrictEqual([])
})

test("a buyer's new email reaches their customer record in Polar once the new address is verified", async ({
  authPage,
  origin,
  page,
  request,
}) => {
  const { email, userId } = await signUpVerifiedBuyer({ origin, page, request })
  await buyLicense({ purchase: { tier: LICENSE.TIER.CORE, userId }, request })
  const newEmail = `buyer-moved.${crypto.randomUUID()}@example.test`

  await authPage.open(ROUTES.APP.SETTINGS.INDEX)
  await waitForHydration(page.getByRole("tabpanel"))
  const address = cardTitled({ page, title: "Profile" })
  await address.getByRole("button", { name: "Change email" }).click()
  await address.getByRole("textbox", { name: "New email address" }).fill(newEmail)
  await address.getByRole("button", { name: "Send the link there" }).click()
  const confirmation = await expectChangeEmailConfirmation({ recipient: email, request })
  await page.goto(confirmation.toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  expect(await polarCustomerEmail({ request, userId })).not.toBe(newEmail)

  const verification = await expectVerificationEmail({ recipient: newEmail, request })
  await page.goto(verification.toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(page).toHaveURL(/\/app\/settings/u)
  await expect.poll(() => polarCustomerEmail({ request, userId })).toBe(newEmail)
})

test.describe("cached data when the account changes", () => {
  test("a client navigation once the cached session is stale after another account signs in shows that account's licence, not the previous one's", async ({
    appPage,
    origin,
    page,
  }) => {
    const navigation = appNavigation(page)
    await page.clock.install()
    await signInThroughTheApi({ email: TEST_LICENSED_ACCOUNT.email, origin, request: page.request })
    await appPage.open(ROUTES.APP.LICENSE)
    await showLicenseKey(page)
    await expect(page.getByText(TEST_LICENSE.key, { exact: true })).toBeVisible()
    await navigation.getByRole("link", { exact: true, name: "Overview" }).click()
    await expect(page).toHaveURL(ROUTES.APP.INDEX)
    await appPage.waitForAppReady()

    await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: page.request })
    await page.clock.fastForward(SESSION.STALE_TIME_MS)
    await navigation.getByRole("link", { exact: true, name: "Licence" }).click()
    await expect(page).toHaveURL(ROUTES.APP.LICENSE)
    await appPage.waitForAppReady()

    await expectOnlyTheCustomersData(page)
  })

  test("signing out and signing in as another account leaves none of the first account's data", async ({ authPage, page }) => {
    await page.setExtraHTTPHeaders(clientHeaders())
    await authPage.gotoSignIn()
    await signInToLicence({ authPage, email: TEST_LICENSED_ACCOUNT.email, page })
    await showLicenseKey(page)
    await expect(page.getByText(TEST_LICENSE.key, { exact: true })).toBeVisible()

    await page.getByRole("button", { exact: true, name: "Sign out" }).click()
    await expect(page).toHaveURL(ROUTES.AUTH.SIGN_IN)
    await authPage.waitForAppReady()
    await signInToLicence({ authPage, email: TEST_CUSTOMER.email, page })

    await expectOnlyTheCustomersData(page)
  })
})

test.describe("display preferences", () => {
  test.use({ timezoneId: BROWSER_TIMEZONE })

  test("a saved time zone moves every time in the app and names the zone", async ({ authPage, context, page }) => {
    const errors: string[] = []
    context.on("weberror", (webError) => errors.push(webError.error().message))
    await context.setExtraHTTPHeaders(clientHeaders())
    await authPage.gotoSignIn()
    await authPage.emailField().fill(TEST_LICENSED_ACCOUNT.email)
    await authPage.passwordField().fill(TEST_PASSWORD)
    await authPage.signInSubmitButton().click()
    await expect(page).toHaveURL(ROUTES.APP.INDEX)

    await test.step("save New York as the time zone", async () => {
      await using tab = await context.newPage()
      await new BasePage(tab).open(PREFERENCES)
      await timeZoneField(tab).fill("New York")
      await tab.getByRole("option", { exact: true, name: "New York (Eastern Time)" }).click()
      await expect(timeZoneField(tab)).toHaveValue("New York (Eastern Time)")
      await saveAndWait(tab)
    })

    await test.step("the licence page shows its times in New York", async () => {
      await using tab = await context.newPage()
      await new BasePage(tab).open(ROUTES.APP.LICENSE)
      await expect(activation(tab)).toContainText("Jan 1, 2025, 7:00 AM EST")
    })

    await test.step("detect the time zone from the browser again, and the licence page follows", async () => {
      await using tab = await context.newPage()
      await new BasePage(tab).open(PREFERENCES)
      await expect(timeZoneField(tab)).toHaveValue("New York (Eastern Time)")
      await tab.getByRole("button", { exact: true, name: "Detect from this browser" }).click()
      await expect(timeZoneField(tab)).toHaveValue("Tokyo (Japan Standard Time)")
      await expectAccessibleInEveryColorScheme(tab)
      await saveAndWait(tab)

      await appNavigation(tab).getByRole("link", { exact: true, name: "Licence" }).click()
      await expect(tab).toHaveURL(ROUTES.APP.LICENSE)
      await expect(activation(tab)).toContainText("Jan 1, 2025, 9:00 PM GMT+9")
    })

    expect(errors).toStrictEqual([])
  })

  test("every locale hydrates the date and time the server printed", async ({ context, origin }) => {
    const errors: string[] = []
    context.on("weberror", (webError) => errors.push(webError.error().message))
    await signInThroughTheApi({ email: TEST_LICENSED_ACCOUNT.email, origin, request: context.request })
    for (const locale of I18N.SUPPORTED_LOCALES) {
      await using tab = await context.newPage()
      const response = await new BasePage(tab).open(localizePathname({ locale, pathname: ROUTES.APP.LICENSE }))
      assert.ok(response)
      const html = await response.text()
      await waitForHydration(activation(tab))
      const texts = await activation(tab)
        .locator("span")
        .evaluateAll((spans) => spans.filter((span) => span.childElementCount === 0).map((span) => span.textContent))
      expect(texts).toHaveLength(3)
      for (const text of texts) {
        expect(html, `${locale}: the server printed "${text}"`).toContain(text)
      }
    }

    expect(errors).toStrictEqual([])
  })
})

test.describe("a licence holder", () => {
  test("sees the tier and the status of the licence on the overview, with a link to the licence page", async ({
    appPage,
    origin,
    page,
    request,
  }) => {
    const { userId } = await signUpVerifiedBuyer({ origin, page, request })
    const { refund } = await buyLicense({ purchase: { tier: LICENSE.TIER.COMPLETE, userId }, request })
    await appPage.open(ROUTES.APP.INDEX)

    const status = cardTitled({ page, title: "Licence" })
    await expect(status.getByText("Complete", { exact: true })).toBeVisible()
    await expect(status.getByText("Active", { exact: true })).toBeVisible()
    await waitForHydration(status)
    await status.getByRole("link", { name: "Manage your licence" }).click()
    await expect(page).toHaveURL(ROUTES.APP.LICENSE)
    await expect(page.getByRole("definition").filter({ hasText: /^Complete$/u })).toBeVisible()

    await refund()
    await appPage.open(ROUTES.APP.INDEX)
    await expect(status.getByText("Refunded", { exact: true })).toBeVisible()
  })

  test("an Agency holder finds how to claim priority support and book the architecture call on the overview and in the purchase email", async ({
    appPage,
    origin,
    page,
    request,
  }) => {
    const { email, userId } = await signUpVerifiedBuyer({ origin, page, request })
    await buyLicense({ purchase: { tier: LICENSE.TIER.AGENCY, userId }, request })
    await appPage.open(ROUTES.APP.INDEX)

    const support = cardTitled({ page, title: licenseMessages.supportPerks.title })
    await expect(support.getByText(/we answer within one business day\.$/u)).toBeVisible()
    await expect(support.getByRole("link", { name: licenseMessages.supportPerks.priority.action })).toHaveAttribute(
      "href",
      `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Priority support, Agency licence")}`,
    )
    await expect(support.getByRole("link", { name: licenseMessages.supportPerks.call.action })).toHaveAttribute(
      "href",
      `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Architecture call, Agency licence")}`,
    )
    expect(await expectPurchaseConfirmation({ recipient: email, request })).toContain(
      encodeURIComponent("Architecture call, Agency licence"),
    )
  })

  test("frees a machine's slot on the licence page, which lowers the count, and that machine is then refused with activationNotFound", async ({
    appPage,
    origin,
    page,
    request,
  }) => {
    const { userId } = await signUpVerifiedBuyer({ origin, page, request })
    const { key } = await buyLicense({ purchase: { tier: LICENSE.TIER.CORE, userId }, request })
    const limit = LICENSE.ACTIVATION_LIMITS[LICENSE.TIER.CORE]
    const kept = await machineConnection({ key, origin })
    const freed = await machineConnection({ key, origin })
    const keptActivation = await sendToApi({
      connection: kept,
      endpoint: API_ENDPOINT.ACTIVATE,
      input: { body: { ...CLI_ACTIVATION.body, label: KEPT_MACHINE } },
    })
    const freedActivation = await sendToApi({
      connection: freed,
      endpoint: API_ENDPOINT.ACTIVATE,
      input: { body: { ...CLI_ACTIVATION.body, label: FREED_MACHINE } },
    })
    assert.ok(keptActivation.success && freedActivation.success)
    await appPage.open(ROUTES.APP.LICENSE)
    await expect(page.getByText(`2 of ${limit}`, { exact: true })).toBeVisible()

    const machine = page.getByRole("row").filter({ has: page.getByText(FREED_MACHINE, { exact: true }) })
    await waitForHydration(machine)
    await machine.getByRole("button", { name: `Free the slot of ${FREED_MACHINE}` }).click()
    await page.getByRole("alertdialog", { name: "Free this slot?" }).getByRole("button", { name: "Free the slot" }).click()

    await expect(page.getByText("Slot freed.")).toBeVisible()
    await expect(page.getByText(`1 of ${limit}`, { exact: true })).toBeVisible()
    await expect(page.getByText(FREED_MACHINE, { exact: true })).toHaveCount(0)
    expect(
      await sendToApi({
        connection: freed,
        endpoint: API_ENDPOINT.VALIDATE,
        input: { params: { activationId: freedActivation.data.activationId } },
      }),
    ).toStrictEqual({
      failure: { code: API_ERROR.ACTIVATION_NOT_FOUND },
      success: false,
    })
    expect(
      await sendToApi({
        connection: kept,
        endpoint: API_ENDPOINT.VALIDATE,
        input: { params: { activationId: keptActivation.data.activationId } },
      }),
    ).toMatchObject({
      success: true,
    })
  })
})

test("a licence holder keeps the licence page, with the tier, the key and the machine limit, when Polar does not answer for the key", async ({
  appPage,
  origin,
  page,
  request,
}) => {
  const { userId } = await signUpVerifiedBuyer({ origin, page, request })
  const { key } = await buyLicense({ purchase: { tier: LICENSE.TIER.CORE, userId }, request })
  await cutOffPolar({ key, request })
  await appPage.open(ROUTES.APP.LICENSE)

  await expect(page.getByRole("definition").filter({ hasText: /^Core$/u })).toBeVisible()
  await showLicenseKey(page)
  await expect(page.getByText(key, { exact: true })).toBeVisible()
  const machines = page.getByRole("status").filter({ hasText: "Polar could not be reached" })
  await expect(machines).toContainText(`limit of ${LICENSE.ACTIVATION_LIMITS[LICENSE.TIER.CORE]}`)
  await expect(page.getByText("No machines have used this key yet.")).toHaveCount(0)
})

test("a licence holder replaces a leaked key on the licence page: the old key is refused, and the new one keeps the machine's slot", async ({
  appPage,
  origin,
  page,
  request,
}) => {
  const { userId } = await signUpVerifiedBuyer({ origin, page, request })
  const { key } = await buyLicense({ purchase: { tier: LICENSE.TIER.CORE, userId }, request })
  const machine = await machineConnection({ key, origin })
  const activated = await sendToApi({ connection: machine, endpoint: API_ENDPOINT.ACTIVATE, input: CLI_ACTIVATION })
  assert.ok(activated.success)
  await appPage.open(ROUTES.APP.LICENSE)

  const replace = page.getByRole("button", { exact: true, name: licenseMessages.replaceKey.button })
  await waitForHydration(replace)
  await showLicenseKey(page)
  await replace.click()
  await page
    .getByRole("alertdialog", { name: licenseMessages.replaceKey.title })
    .getByRole("button", { exact: true, name: licenseMessages.replaceKey.confirm })
    .click()
  await expect(page.getByText(licenseMessages.replaceKey.success)).toBeVisible()
  await expect(page.getByText(key, { exact: true })).toHaveCount(0)
  const prefix = key.slice(0, key.indexOf("-") + 1)
  const newKey = await page
    .locator("code")
    .filter({ hasText: new RegExp(`^${prefix}`, "u") })
    .textContent()
  assert.ok(typeof newKey === "string" && newKey !== key)

  expect(
    await sendToApi({
      connection: machine,
      endpoint: API_ENDPOINT.VALIDATE,
      input: { params: { activationId: activated.data.activationId } },
    }),
  ).toStrictEqual({
    failure: { code: API_ERROR.INVALID_LICENSE_KEY },
    success: false,
  })
  const renewed = { ...machine, credentials: { ...machine.credentials, key: newKey } }
  expect(await sendToApi({ connection: renewed, endpoint: API_ENDPOINT.ACTIVATE, input: CLI_ACTIVATION })).toMatchObject({
    data: { license: { machinesUsed: 1 } },
    success: true,
  })
})

const offer = (page: Page) => page.getByRole("region", { name: "Get your licence" })

const price = ({ amount, page }: { readonly amount: number; readonly page: Page }) =>
  offer(page).getByText(`$${amount}`, { exact: true }).filter({ visible: true })

const openOffer = async ({
  appPage,
  authPage,
  page,
}: {
  readonly appPage: BasePage
  readonly authPage: AuthPage
  readonly page: Page
}): Promise<void> => {
  await authPage.signIn(TEST_CUSTOMER.email)
  await expect(page).toHaveURL(/\/app\/?$/u)
  await appPage.open(ROUTES.APP.LICENSE)
}

test.describe("the licence offer", () => {
  test("shows each tier's full price outside the regional-pricing countries", async ({ appPage, authPage, page }) => {
    await openOffer({ appPage, authPage, page })

    for (const tier of LICENSE.TIERS) {
      await expect(price({ amount: LICENSE_TEST_PRICES[tier], page })).toHaveCount(1)
    }

    await expect(offer(page).locator("s").filter({ visible: true })).toHaveCount(0)
  })

  test.describe("in a regional-pricing country", () => {
    test.use({ extraHTTPHeaders: { [HTTP.HEADER.COUNTRY]: REGIONAL_COUNTRY } })

    test("shows each tier's regional price beside a regional pricing label, with nothing struck through", async ({
      appPage,
      authPage,
      page,
    }) => {
      await openOffer({ appPage, authPage, page })

      for (const tier of LICENSE.TIERS) {
        const regional = `$${testRegionalPrice({ country: REGIONAL_COUNTRY, price: LICENSE_TEST_PRICES[tier] })}`
        await expect.poll(() => offer(page).ariaSnapshot()).toContain(`- paragraph: ${regional} one-time Regional pricing`)
      }

      await expect(offer(page).locator("s")).toHaveCount(0)
    })
  })
})
