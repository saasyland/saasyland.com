import assert from "node:assert/strict"

import type { Page } from "@playwright/test"
import { API_ENDPOINT, API_ERROR } from "@saasyland/stack/api"

import { POLAR_ORGANIZATION_SLUG } from "~/src/integrations/polar/polar.constants"
import { POLAR_DASHBOARD_HOSTS } from "~/src/integrations/polar/polar.boot"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { COUNTRY_HEADER } from "~/src/modules/_core/constants/api"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { LICENSE_ACTIVATION_LIMITS, LICENSE_TIER, LICENSE_TIERS } from "~/src/modules/license/license.constants"
import { LICENSE_TEST_PRICES, testRegionalPrice } from "~/src/modules/license/__test__/fixtures/polar-product"
import { SESSION_STALE_TIME_MS } from "~/src/modules/session/session.constants"
import { TEST_CUSTOMER, TEST_PASSWORD } from "~/e2e/data/accounts"
import { TEST_LICENSE, TEST_LICENSED_ACCOUNT, TEST_UNLICENSED_ORDER } from "~/e2e/data/licenses"
import { TEST_POLAR } from "~/e2e/data/polar-settings"
import { PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { accessibilityViolations, COLOR_SCHEMES } from "~/e2e/fixtures/accessibility"
import { expect, signInAsAdmin, signInThroughTheApi, test } from "~/e2e/fixtures/auth"
import { signUpVerifiedBuyer } from "~/e2e/fixtures/buyer"
import { CLI_ACTIVATION, machineConnection, sendToApi } from "~/e2e/fixtures/cli-api"
import { expectChangeEmailConfirmation, expectVerificationEmail } from "~/e2e/fixtures/emails"
import { buyLicense, cutOffPolar, polarCustomerEmail, showLicenseKey } from "~/e2e/fixtures/license"
import { expectPurchaseConfirmation } from "~/e2e/fixtures/license-emails"
import type { AuthPage } from "~/e2e/pages/auth-page"
import { APP_NAVIGATION_WAIT_UNTIL, BasePage, openInNewTab } from "~/e2e/pages/base-page"
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"
import licenseMessages from "~/messages/en-US/pages.license.json" with { type: "json" }
import { SETTINGS_TAB } from "~/src/data/auth"
import { clientHeaders } from "~/e2e/fixtures/address"
import { cardTitled } from "~/e2e/fixtures/cards"

const BROWSER_TIMEZONE = "Asia/Tokyo"
const REGIONAL_COUNTRY = "IN"
const KEPT_MACHINE = "Kept laptop"
const FREED_MACHINE = "Old desktop"

const timeZoneField = (page: Page) => page.getByRole("combobox", { name: "Time zone", exact: true })

const saveAndWait = async (page: Page): Promise<void> => {
  await page.getByRole("button", { name: "Save preferences", exact: true }).click()
  await expect(page.getByText("Preferences saved.", { exact: true })).toBeVisible()
}

const activation = (page: Page) => page.getByRole("row").filter({ hasText: TEST_LICENSE.activation.label })

test("customer opens the licence from the app navigation in English and Polish", async ({ appPage, authPage, page }, testInfo) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await authPage.signIn(TEST_CUSTOMER.email)
  await expect(page).toHaveURL(/\/app\/?$/u)
  await appPage.waitForAppReady()
  await appPage.waitForHydration(page.getByRole("main"))

  const navigation = page.getByRole("navigation", { name: "App navigation", exact: true })
  await navigation.getByRole("link", { name: "Licence", exact: true }).click()
  await expect(page).toHaveURL(/\/app\/license$/u)
  await expect(navigation.getByRole("link", { name: "Licence", exact: true })).toHaveAttribute("aria-current", "page")
  await expect(page.getByRole("heading", { level: 1, name: "Licence", exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: "Get Core", exact: true })).toBeVisible()
  await page.screenshot({ animations: "disabled", fullPage: true, path: testInfo.outputPath("app-license-desktop.png") })

  await navigation.getByRole("link", { name: "Overview", exact: true }).click()
  await expect(page).toHaveURL(/\/app\/?$/u)
  await expect(navigation.getByRole("link", { name: "Overview", exact: true })).toHaveAttribute("aria-current", "page")

  await appPage.open("/pl-PL/app")
  await appPage.waitForHydration(page.getByRole("main"))
  const polishNavigation = page.getByRole("navigation", { name: "Nawigacja aplikacji", exact: true })
  await polishNavigation.getByRole("link", { name: "Licencja", exact: true }).click()
  await expect(page).toHaveURL(/\/pl-PL\/app\/license$/u)
  await expect(polishNavigation.getByRole("link", { name: "Licencja", exact: true })).toHaveAttribute("aria-current", "page")
  await expect(page.getByRole("heading", { level: 1, name: "Licencja", exact: true })).toBeVisible()
  await page.screenshot({ animations: "disabled", fullPage: true, path: testInfo.outputPath("app-license-polish.png") })
  expect(errors).toEqual([])
})

test("customer opens the licence from the mobile app sidebar and signing out protects it", async ({ appPage, authPage, page }, testInfo) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.setViewportSize(PHONE_VIEWPORT)
  await authPage.signIn(TEST_CUSTOMER.email)
  await expect(page).toHaveURL(/\/app\/?$/u)
  await appPage.waitForAppReady()

  const sidebar = page.getByRole("dialog", { name: "Sidebar", exact: true })
  const trigger = page.getByRole("button", { name: "Toggle Sidebar", exact: true })
  await trigger.click()
  await expect(sidebar).toBeVisible()
  await sidebar.getByRole("link", { name: "Licence", exact: true }).click()
  await expect(page).toHaveURL(/\/app\/license$/u)
  await expect(sidebar).not.toBeVisible()
  await expect(page.getByRole("heading", { level: 1, name: "Licence", exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.screenshot({ animations: "disabled", fullPage: true, path: testInfo.outputPath("app-license-mobile.png") })

  await trigger.click()
  await sidebar.getByRole("button", { name: "Sign out", exact: true }).click()
  await expect(page).toHaveURL(/\/auth\/sign-in$/u)
  await appPage.waitForAppReady()
  await page.goto("/app/license", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(page).toHaveURL(`/auth/sign-in?redirect=${encodeURIComponent("/app/license")}`)
  await appPage.waitForAppReady()
  await expect(authPage.signInSubmitButton()).toBeEnabled()
  expect(errors).toEqual([])
})

test("admin finds a paid licence order without a licence on the dashboard, linked to the order in Polar", async ({
  page,
}) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await signInAsAdmin(page)

  const heading = page.getByRole("heading", { level: 2, name: "Paid orders without a licence", exact: true })
  const panel = page.locator("[data-slot=card]").filter({ has: heading })
  const orderLink = page.getByRole("link", { name: `Open order ${TEST_UNLICENSED_ORDER.id} in Polar`, exact: true })
  const link = panel.locator(orderLink)
  await expect(link).toHaveAttribute(
    "href",
    `https://${POLAR_DASHBOARD_HOSTS[TEST_POLAR.POLAR_SERVER]}/dashboard/${POLAR_ORGANIZATION_SLUG}/sales/${TEST_UNLICENSED_ORDER.id}`,
  )
  await expect(link).toHaveAttribute("target", "_blank")
  const row = panel.getByRole("listitem").filter({ has: orderLink })
  await expect(row).toContainText(TEST_UNLICENSED_ORDER.customerId)
  await expect(row).toContainText(
    new Intl.NumberFormat(I18N.DEFAULT_LOCALE, { currency: DEFAULT_CURRENCY_CODE, style: "currency" }).format(
      LICENSE_TEST_PRICES[TEST_UNLICENSED_ORDER.tier],
    ),
  )
  expect(errors).toEqual([])
})

test("a buyer's new email reaches their customer record in Polar once the new address is verified", async ({ authPage, origin, page, request }) => {
  const { email, userId } = await signUpVerifiedBuyer({ origin, page, request })
  await buyLicense({ request, purchase: { tier: LICENSE_TIER.CORE, userId } })
  const newEmail = `buyer-moved.${crypto.randomUUID()}@example.test`

  await authPage.open(ROUTES.APP.SETTINGS.INDEX)
  await authPage.waitForHydration(page.getByRole("tabpanel"))
  const address = cardTitled({ page, title: "Profile" })
  await address.getByRole("button", { name: "Change email" }).click()
  await address.getByRole("textbox", { name: "New email address" }).fill(newEmail)
  await address.getByRole("button", { name: "Send the link there" }).click()
  await page.goto((await expectChangeEmailConfirmation({ request, recipient: email })).toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  expect(await polarCustomerEmail({ request, userId })).not.toBe(newEmail)

  await page.goto((await expectVerificationEmail({ request, recipient: newEmail })).toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(page).toHaveURL(/\/app\/settings/u)
  await expect.poll(() => polarCustomerEmail({ request, userId })).toBe(newEmail)
})

test.describe("cached data when the account changes", () => {
  test("a client navigation once the cached session is stale after another account signs in shows that account's licence, not the previous one's", async ({
    appPage,
    origin,
    page,
  }) => {
    const navigation = page.getByRole("navigation", { name: "App navigation", exact: true })
    await page.clock.install()
    await signInThroughTheApi({ email: TEST_LICENSED_ACCOUNT.email, origin, request: page.request })
    await appPage.open("/app/license")
    await showLicenseKey(page)
    await expect(page.getByText(TEST_LICENSE.key, { exact: true })).toBeVisible()
    await navigation.getByRole("link", { name: "Overview", exact: true }).click()
    await expect(page).toHaveURL("/app")
    await appPage.waitForAppReady()

    await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: page.request })
    await page.clock.fastForward(SESSION_STALE_TIME_MS)
    await navigation.getByRole("link", { name: "Licence", exact: true }).click()
    await expect(page).toHaveURL("/app/license")
    await appPage.waitForAppReady()

    await expect(page.getByRole("heading", { name: "Get your licence", exact: true })).toBeVisible()
    await expect(page.getByText(TEST_CUSTOMER.email, { exact: true })).toBeVisible()
    await expect(page.getByText(TEST_LICENSE.key, { exact: true })).toHaveCount(0)
    await expect(page.getByText(TEST_LICENSED_ACCOUNT.email, { exact: true })).toHaveCount(0)
  })

  test("signing out and signing in as another account leaves none of the first account's data", async ({ appPage, authPage, page }) => {
    const navigation = page.getByRole("navigation", { name: "App navigation", exact: true })
    await page.setExtraHTTPHeaders(clientHeaders())
    await authPage.gotoSignIn()
    await authPage.emailField().fill(TEST_LICENSED_ACCOUNT.email)
    await authPage.passwordField().fill(TEST_PASSWORD)
    await authPage.signInSubmitButton().click()
    await expect(page).toHaveURL("/app")
    await appPage.waitForAppReady()
    await navigation.getByRole("link", { name: "Licence", exact: true }).click()
    await expect(page).toHaveURL("/app/license")
    await appPage.waitForAppReady()
    await showLicenseKey(page)
    await expect(page.getByText(TEST_LICENSE.key, { exact: true })).toBeVisible()

    await page.getByRole("button", { name: "Sign out", exact: true }).click()
    await expect(page).toHaveURL("/auth/sign-in")
    await authPage.waitForAppReady()
    await authPage.emailField().fill(TEST_CUSTOMER.email)
    await authPage.passwordField().fill(TEST_PASSWORD)
    await authPage.signInSubmitButton().click()
    await expect(page).toHaveURL("/app")
    await appPage.waitForAppReady()
    await navigation.getByRole("link", { name: "Licence", exact: true }).click()
    await expect(page).toHaveURL("/app/license")
    await appPage.waitForAppReady()

    await expect(page.getByRole("heading", { name: "Get your licence", exact: true })).toBeVisible()
    await expect(page.getByText(TEST_CUSTOMER.email, { exact: true })).toBeVisible()
    await expect(page.getByText(TEST_LICENSE.key, { exact: true })).toHaveCount(0)
    await expect(page.getByText(TEST_LICENSED_ACCOUNT.email, { exact: true })).toHaveCount(0)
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
    await expect(page).toHaveURL("/app")

    const { tab: settings } = await openInNewTab({ context, path: `${ROUTES.APP.SETTINGS.INDEX}?tab=${SETTINGS_TAB.PREFERENCES}` })
    await timeZoneField(settings).fill("New York")
    await settings.getByRole("option", { name: "New York (Eastern Time)", exact: true }).click()
    await expect(timeZoneField(settings)).toHaveValue("New York (Eastern Time)")
    await saveAndWait(settings)
    await settings.close()

    const { tab: license } = await openInNewTab({ context, path: "/app/license" })
    await expect(activation(license)).toContainText("Jan 1, 2025, 7:00 AM EST")
    await license.close()

    const { tab: settingsAgain } = await openInNewTab({ context, path: `${ROUTES.APP.SETTINGS.INDEX}?tab=${SETTINGS_TAB.PREFERENCES}` })
    await expect(timeZoneField(settingsAgain)).toHaveValue("New York (Eastern Time)")
    await settingsAgain.getByRole("button", { name: "Detect from this browser", exact: true }).click()
    await expect(timeZoneField(settingsAgain)).toHaveValue("Tokyo (Japan Standard Time)")
    for (const colorScheme of COLOR_SCHEMES) {
      await settingsAgain.emulateMedia({ colorScheme })
      expect(await accessibilityViolations(settingsAgain)).toEqual([])
    }
    await saveAndWait(settingsAgain)

    await settingsAgain
      .getByRole("navigation", { name: "App navigation", exact: true })
      .getByRole("link", { name: "Licence", exact: true })
      .click()
    await expect(settingsAgain).toHaveURL("/app/license")
    await expect(activation(settingsAgain)).toContainText("Jan 1, 2025, 9:00 PM GMT+9")
    expect(errors).toEqual([])
  })

  test("every locale hydrates the date and time the server printed", async ({ context, origin }) => {
    const errors: string[] = []
    context.on("weberror", (webError) => errors.push(webError.error().message))
    await signInThroughTheApi({ email: TEST_LICENSED_ACCOUNT.email, origin, request: context.request })
    for (const locale of I18N.SUPPORTED_LOCALES) {
      const prefix = locale === I18N.DEFAULT_LOCALE ? "" : `/${locale}`
      const { response, tab } = await openInNewTab({ context, path: `${prefix}/app/license` })
      const html = (await response?.text()) ?? ""
      await new BasePage(tab).waitForHydration(activation(tab))
      const texts = await activation(tab)
        .locator("span")
        .evaluateAll((spans) => spans.filter((span) => span.childElementCount === 0).map((span) => span.textContent ?? ""))
      expect(texts).toHaveLength(3)
      for (const text of texts) expect(html.includes(text), `${locale}: the server printed "${text}"`).toBe(true)
      await tab.close()
    }
    expect(errors).toEqual([])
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
    const { refund } = await buyLicense({ request, purchase: { tier: LICENSE_TIER.COMPLETE, userId } })
    await appPage.open(ROUTES.APP.INDEX)

    const status = cardTitled({ page, title: "Licence" })
    await expect(status.getByText("Complete", { exact: true })).toBeVisible()
    await expect(status.getByText("Active", { exact: true })).toBeVisible()
    await appPage.waitForHydration(status)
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
    await buyLicense({ request, purchase: { tier: LICENSE_TIER.AGENCY, userId } })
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
    expect(await expectPurchaseConfirmation({ request, recipient: email })).toContain(encodeURIComponent("Architecture call, Agency licence"))
  })

  test("frees a machine's slot on the licence page, which lowers the count, and that machine is then refused with activationNotFound", async ({
    appPage,
    origin,
    page,
    request,
  }) => {
    const { userId } = await signUpVerifiedBuyer({ origin, page, request })
    const { key } = await buyLicense({ request, purchase: { tier: LICENSE_TIER.CORE, userId } })
    const limit = LICENSE_ACTIVATION_LIMITS[LICENSE_TIER.CORE]
    const kept = await machineConnection({ key, origin })
    const freed = await machineConnection({ key, origin })
    const keptActivation = await sendToApi({ endpoint: API_ENDPOINT.ACTIVATE, input: { body: { ...CLI_ACTIVATION.body, label: KEPT_MACHINE } }, connection: kept })
    const freedActivation = await sendToApi({ endpoint: API_ENDPOINT.ACTIVATE, input: { body: { ...CLI_ACTIVATION.body, label: FREED_MACHINE } }, connection: freed })
    assert(keptActivation.success && freedActivation.success)
    await appPage.open(ROUTES.APP.LICENSE)
    await expect(page.getByText(`2 of ${String(limit)}`, { exact: true })).toBeVisible()

    const machine = page.getByRole("row").filter({ has: page.getByText(FREED_MACHINE, { exact: true }) })
    await appPage.waitForHydration(machine)
    await machine.getByRole("button", { name: `Free the slot of ${FREED_MACHINE}` }).click()
    await page.getByRole("alertdialog", { name: "Free this slot?" }).getByRole("button", { name: "Free the slot" }).click()

    await expect(page.getByText("Slot freed.")).toBeVisible()
    await expect(page.getByText(`1 of ${String(limit)}`, { exact: true })).toBeVisible()
    await expect(page.getByText(FREED_MACHINE, { exact: true })).toHaveCount(0)
    expect(await sendToApi({ endpoint: API_ENDPOINT.VALIDATE, input: { params: { activationId: freedActivation.data.activationId } }, connection: freed })).toStrictEqual({
      failure: { code: API_ERROR.ACTIVATION_NOT_FOUND },
      success: false,
    })
    expect(await sendToApi({ endpoint: API_ENDPOINT.VALIDATE, input: { params: { activationId: keptActivation.data.activationId } }, connection: kept })).toMatchObject({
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
  const { key } = await buyLicense({ request, purchase: { tier: LICENSE_TIER.CORE, userId } })
  await cutOffPolar({ request, key })
  await appPage.open(ROUTES.APP.LICENSE)

  await expect(page.getByRole("definition").filter({ hasText: /^Core$/u })).toBeVisible()
  await showLicenseKey(page)
  await expect(page.getByText(key, { exact: true })).toBeVisible()
  const machines = page.getByRole("status").filter({ hasText: "Polar could not be reached" })
  await expect(machines).toContainText(`limit of ${String(LICENSE_ACTIVATION_LIMITS[LICENSE_TIER.CORE])}`)
  await expect(page.getByText("No machines have used this key yet.")).toHaveCount(0)
})

test("a licence holder replaces a leaked key on the licence page: the old key is refused, and the new one keeps the machine's slot", async ({
  appPage,
  origin,
  page,
  request,
}) => {
  const { userId } = await signUpVerifiedBuyer({ origin, page, request })
  const { key } = await buyLicense({ request, purchase: { tier: LICENSE_TIER.CORE, userId } })
  const machine = await machineConnection({ key, origin })
  const activated = await sendToApi({ endpoint: API_ENDPOINT.ACTIVATE, input: CLI_ACTIVATION, connection: machine })
  assert(activated.success)
  await appPage.open(ROUTES.APP.LICENSE)

  const replace = page.getByRole("button", { exact: true, name: licenseMessages.replaceKey.button })
  await appPage.waitForHydration(replace)
  await showLicenseKey(page)
  await replace.click()
  await page.getByRole("alertdialog", { name: licenseMessages.replaceKey.title }).getByRole("button", { exact: true, name: licenseMessages.replaceKey.confirm }).click()
  await expect(page.getByText(licenseMessages.replaceKey.success)).toBeVisible()
  await expect(page.getByText(key, { exact: true })).toHaveCount(0)
  const newKey = await page
    .locator("code")
    .filter({ hasText: new RegExp(`^${key.slice(0, key.indexOf("-") + 1)}`, "u") })
    .textContent()
  assert(newKey !== null && newKey !== key)

  expect(await sendToApi({ endpoint: API_ENDPOINT.VALIDATE, input: { params: { activationId: activated.data.activationId } }, connection: machine })).toStrictEqual({
    failure: { code: API_ERROR.INVALID_LICENSE_KEY },
    success: false,
  })
  const renewed = { ...machine, credentials: { ...machine.credentials, key: newKey } }
  expect(await sendToApi({ endpoint: API_ENDPOINT.ACTIVATE, input: CLI_ACTIVATION, connection: renewed })).toMatchObject({ data: { license: { machinesUsed: 1 } }, success: true })
})

test.describe("the licence offer", () => {
  const offer = (page: Page) => page.getByRole("region", { name: "Get your licence" })

  const price = ({ amount, page }: { readonly amount: number; readonly page: Page }) => offer(page).getByText(`$${String(amount)}`, { exact: true }).filter({ visible: true })

  const openOffer = async ({ appPage, authPage, page }: { readonly appPage: BasePage; readonly authPage: AuthPage; readonly page: Page }): Promise<void> => {
    await authPage.signIn(TEST_CUSTOMER.email)
    await expect(page).toHaveURL(/\/app\/?$/u)
    await appPage.open(ROUTES.APP.LICENSE)
  }

  test("shows each tier's full price outside the regional-pricing countries", async ({ appPage, authPage, page }) => {
    await openOffer({ appPage, authPage, page })

    for (const tier of LICENSE_TIERS) {
      await expect(price({ page, amount: LICENSE_TEST_PRICES[tier] })).toHaveCount(1)
    }
    await expect(offer(page).locator("s").filter({ visible: true })).toHaveCount(0)
  })

  test.describe("in a regional-pricing country", () => {
    test.use({ extraHTTPHeaders: { [COUNTRY_HEADER]: REGIONAL_COUNTRY } })

    test("shows each tier's regional price beside a regional pricing label, with nothing struck through", async ({
      appPage,
      authPage,
      page,
    }) => {
      await openOffer({ appPage, authPage, page })

      for (const tier of LICENSE_TIERS) {
        const regional = `$${String(testRegionalPrice({ price: LICENSE_TEST_PRICES[tier], country: REGIONAL_COUNTRY }))}`
        await expect.poll(async () => offer(page).ariaSnapshot()).toContain(`- paragraph: ${regional} one-time Regional pricing`)
      }
      await expect(offer(page).locator("s")).toHaveCount(0)
    })
  })
})
