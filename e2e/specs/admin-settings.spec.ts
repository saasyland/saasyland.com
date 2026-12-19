import { isDeepStrictEqual } from "node:util"

import type { APIRequestContext, Browser, BrowserContext, Locator, Page } from "@playwright/test"

import authErrors from "~/messages/en-US/auth.errors.json" with { type: "json" }
import authSecurityMessages from "~/messages/en-US/auth.security.json" with { type: "json" }
import settingsMessages from "~/messages/en-US/pages.admin.settings.json" with { type: "json" }
import { HTTP_STATUS, IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { BUSINESS_LOGO_PATH_PREFIX, BUSINESS_LOGO_STORED_TYPES } from "~/src/modules/business-profile/business-profile.logo"
import { ROUTES } from "~/src/routes"
import { TEST_ACCOUNTS, TEST_PASSWORD, TWO_FACTOR_TEST_EMAILS } from "~/e2e/data/accounts"
import { expect, expireCookieCache, test } from "~/e2e/fixtures/auth"
import { expectPasswordChangedEmail, expectVerificationEmail } from "~/e2e/fixtures/emails"
import { totpCode } from "~/e2e/fixtures/totp"
import { signInThroughTheApi, turnOnTestTwoFactor } from "~/e2e/fixtures/two-factor"
import { AuthPage } from "~/e2e/pages"
import { APP_NAVIGATION_WAIT_UNTIL, type BasePage, recordRenderedLocations, RENDERED_LOCATION_KEY } from "~/e2e/pages/base-page"
import twoFactorSetupMessages from "~/messages/en-US/pages.auth.two-factor-setup.json" with { type: "json" }
import { SETTINGS_TAB, type SettingsTab } from "~/src/data/auth"
import { ownAddress } from "~/e2e/fixtures/address"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { LOCAL_SERVER_ORIGIN } from "~/src/platform/local-server"

const [admin] = TEST_ACCOUNTS
const { business, logo } = settingsMessages

const NEW_PASSWORD = "AdminSettings456!"
const BACKUP_CODE_COUNT = 10
const FIREFOX_ON_WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:145.0) Gecko/20100101 Firefox/145.0"
const SAFARI_ON_IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1"

const LOGO_PNG = {
  buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAECAYAAACzzX7wAAAAEklEQVR4nGO4aWDwHx9moL0CAEhyRwG9n2cfAAAAAElFTkSuQmCC", "base64"),
  mimeType: BUSINESS_LOGO_STORED_TYPES.png,
  name: "logo.png",
}

const SAVE_LOGO = new RegExp(`^(?:${logo.upload}|${logo.replace})$`, "u")

const LOGO_SOURCE = new RegExp(`^${BUSINESS_LOGO_PATH_PREFIX}/[\\da-f-]{36}\\.(?:webp|png)$`, "u")

const ADMIN_HOME = /\/admin\/?$/u

const TWO_FACTOR_SETUP = /\/auth\/two-factor-setup(?:\?.*)?$/u

interface Browsers {
  readonly baseURL: string | undefined
  readonly browser: Browser
}

interface Device {
  readonly context: BrowserContext
  readonly page: Page
}

const clientHeaders = (): Record<string, string> => ({ [IP_ADDRESS_HEADER]: ownAddress() })

const section = ({ page, title }: { readonly page: Page; readonly title: string }): Locator =>
  page.locator("[data-slot=card]").filter({ has: page.getByRole("heading", { exact: true, level: 2, name: title }) })

interface BusinessProfileValues {
  readonly address: string
  readonly name: string
  readonly supportEmail: string
}

const businessFields = (page: Page): Record<keyof BusinessProfileValues, Locator> => ({
  address: page.getByRole("textbox", { name: business.address }),
  name: page.getByRole("textbox", { name: business.name }),
  supportEmail: page.getByRole("textbox", { name: business.supportEmail }),
})

const saveBusinessProfile = async ({ page, profile }: { readonly page: Page; readonly profile: BusinessProfileValues }): Promise<void> => {
  const fields = businessFields(page)
  await fields.name.fill(profile.name)
  await fields.supportEmail.fill(profile.supportEmail)
  await fields.address.fill(profile.address)
  await page.getByRole("button", { name: business.save }).click()
  await expect(page.getByText(business.saved)).toBeVisible()
}

const readBusinessProfile = async (page: Page): Promise<BusinessProfileValues> => {
  const fields = businessFields(page)

  return { address: await fields.address.inputValue(), name: await fields.name.inputValue(), supportEmail: await fields.supportEmail.inputValue() }
}

const openBusinessSettings = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }): Promise<void> => {
  await page.goto(`${ROUTES.ADMIN.SETTINGS}?tab=${SETTINGS_TAB.BUSINESS}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
}

const businessTest = test.extend<{ originalBusinessProfile: BusinessProfileValues }>({
  originalBusinessProfile: async ({ appPage, authPage, page }, runWith) => {
    await authPage.signIn(admin.email)
    await expect(page).toHaveURL(ADMIN_HOME)
    await openBusinessSettings({ appPage, page })
    const original = await readBusinessProfile(page)

    await runWith(original)

    await openBusinessSettings({ appPage, page })
    if (!isDeepStrictEqual(await readBusinessProfile(page), original)) {
      await saveBusinessProfile({ page, profile: original })
    }
  },
})

const twoFactorEmails = new Set<string>(TWO_FACTOR_TEST_EMAILS)

const signInWith = async ({ email, page, password = TEST_PASSWORD, withCode = twoFactorEmails.has(email) }: { readonly email: string; readonly page: Page; readonly password?: string; readonly withCode?: boolean }): Promise<void> => {
  const authPage = new AuthPage(page)
  await page.setExtraHTTPHeaders(clientHeaders())
  await authPage.gotoSignIn()
  await authPage.emailField().fill(email)
  await authPage.passwordField().fill(password)
  await authPage.signInSubmitButton().click()
  if (withCode) {
    await authPage.completeTwoFactor()
  }
}

const openDevice = async ({ browsers: { baseURL, browser }, email, userAgent }: { readonly browsers: Browsers; readonly email: string; readonly userAgent?: string }): Promise<Device> => {
  const context = await browser.newContext({ ...(baseURL === undefined ? {} : { baseURL }), ...(userAgent === undefined ? {} : { userAgent }) })
  await context.addInitScript(recordRenderedLocations, RENDERED_LOCATION_KEY)
  const page = await context.newPage()
  await signInWith({ page, email })
  return { context, page }
}

const addAdmin = async ({ baseURL, browser }: Browsers): Promise<string> => {
  const email = `settings-admin.${crypto.randomUUID()}@example.test`
  const origin = baseURL ?? LOCAL_SERVER_ORIGIN
  const context = await browser.newContext({ baseURL: origin })
  await signInThroughTheApi({ request: context.request, origin, email: admin.email })
  const created = await context.request.post(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.ADMIN_CREATE_USER}`, {
    data: { email, name: "Settings Admin", password: TEST_PASSWORD, role: ROLE_CODES.ADMIN },
    headers: { ...clientHeaders(), Origin: origin },
  })
  expect(created.ok()).toBe(true)
  await context.close()
  return email
}

const signInAsNewAdmin = async (
  { authPage, baseURL, browser, page, request }: Browsers & { authPage: AuthPage; page: Page; request: APIRequestContext },
): Promise<string> => {
  const email = await addAdmin({ baseURL, browser })
  await signInWith({ page, email })
  await expect(page).toHaveURL(/\/auth\/verify-email\?.*unverified=true/u)
  await authPage.waitForAppReady()
  await page.goto((await expectVerificationEmail({ request, recipient: email })).toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(page).toHaveURL(TWO_FACTOR_SETUP)
  return email
}

const signInAsNewAdminWithTwoFactor = async (
  options: Browsers & { authPage: AuthPage; page: Page; request: APIRequestContext },
): Promise<string> => {
  const email = await signInAsNewAdmin(options)
  await turnOnTestTwoFactor({ request: options.request, email })
  await expireCookieCache(options.page.context())
  twoFactorEmails.add(email)
  await options.page.goto(ROUTES.ADMIN.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(options.page).toHaveURL(ADMIN_HOME)
  return email
}

const openSettings = async ({ authPage, page, tab }: { readonly authPage: AuthPage; readonly page: Page; readonly tab: SettingsTab }): Promise<void> => {
  await page.goto(`${ROUTES.ADMIN.SETTINGS}?tab=${tab}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await authPage.waitForAppReady()
  await authPage.waitForHydration(page.getByRole("tabpanel"))
}

const expectSignedOut = async (page: Page): Promise<void> => {
  await expireCookieCache(page.context())
  await page.goto(ROUTES.ADMIN.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(page).toHaveURL(/\/auth\/sign-in/u)
}

const fillCode = async ({ code, page }: { readonly code: string; readonly page: Page }): Promise<void> => {
  await page.getByRole("textbox", { name: /code/iu }).first().fill(code)
}

test.describe("admin security settings", () => {
  test("an admin changes their password with the current one, and only the new password signs them in", async ({
    authPage,
    baseURL,
    browser,
    page,
    request,
  }) => {
    const email = await signInAsNewAdminWithTwoFactor({ authPage, baseURL, browser, page, request })
    await openSettings({ page, authPage, tab: SETTINGS_TAB.SECURITY })

    const password = section({ page, title: "Security" })
    await password.getByLabel("Current password").fill(TEST_PASSWORD)
    await password.getByLabel("New password").fill(NEW_PASSWORD)
    await password.getByRole("button", { name: "Change password" }).click()
    await expect(page.getByText("Your password was changed, and every other device was signed out.")).toBeVisible()
    await expectPasswordChangedEmail({ request, recipient: email })

    await page.context().clearCookies()
    await signInWith({ page, email, password: TEST_PASSWORD, withCode: false })
    await expect(page.getByText(authErrors.invalidEmailOrPassword)).toBeVisible()
    await signInWith({ page, email, password: NEW_PASSWORD })
    await expect(page).toHaveURL(ADMIN_HOME)
  })

  test("a new admin is sent from the console to the two-factor step, turns it on with a code, lands on the page they opened without a reload, and is sent back after turning it off", async ({
    authPage,
    baseURL,
    browser,
    page,
    request,
  }) => {
    const email = await signInAsNewAdmin({ authPage, baseURL, browser, page, request })
    await authPage.waitForAppReady()
    await expect(page.getByRole("heading", { level: 1, name: twoFactorSetupMessages.title })).toBeVisible()
    const { needs } = twoFactorSetupMessages
    await expect(page.getByRole("main").getByRole("listitem")).toHaveText([needs.app, needs.password, needs.codes])
    await page.goto(ROUTES.ADMIN.USERS.ALL, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(page).toHaveURL((url) => url.pathname === ROUTES.AUTH.TWO_FACTOR_SETUP && url.searchParams.get("redirect") === ROUTES.ADMIN.USERS.ALL)
    await authPage.waitForAppReady()
    await authPage.waitForHydration(page.getByRole("main"))
    await page.getByRole("button", { name: twoFactorSetupMessages.start }).click()

    const dialog = page.getByRole("dialog", { name: "Turn on two-factor authentication" })
    await dialog.getByLabel("Current password").fill(TEST_PASSWORD)
    await dialog.getByRole("button", { name: "Continue" }).click()
    await expect(dialog.getByRole("img", { name: "QR code for your authenticator app" })).toBeVisible()
    await expect(dialog.getByRole("textbox", { name: /code/iu })).toBeFocused()
    const setupKey = (await dialog.locator("code").innerText()).replaceAll(/\s/gu, "")
    await fillCode({ page, code: totpCode({ secret: setupKey }) })
    await dialog.getByRole("button", { name: "Verify and turn on" }).click()

    const codesDialog = page.getByRole("dialog", { name: "Save your backup codes" })
    await expect(codesDialog.getByRole("listitem")).toHaveCount(BACKUP_CODE_COUNT)
    await page.evaluate(() => {
      document.documentElement.dataset["e2eKept"] = "true"
    })
    await codesDialog.getByRole("button", { name: "I've saved them" }).click()
    await expect(page).toHaveURL(ROUTES.ADMIN.USERS.ALL)
    await expect(page.getByText(authSecurityMessages.twoFactor.consoleOpen)).toBeVisible()
    await expect(page.locator("html")).toHaveAttribute("data-e2e-kept", "true")

    const withCode = await openDevice({ browsers: { baseURL, browser }, email })
    await expect(withCode.page).toHaveURL(/\/auth\/two-factor/u)
    await new AuthPage(withCode.page).waitForAppReady()
    await fillCode({ page: withCode.page, code: totpCode({ secret: setupKey }) })
    await withCode.page.getByTestId("two-factor-form-submit-button").click()
    await expect(withCode.page).toHaveURL(ADMIN_HOME)
    await withCode.context.close()

    await openSettings({ page, authPage, tab: SETTINGS_TAB.SECURITY })
    const consoleTwoFactor = section({ page, title: "Security" })
    await consoleTwoFactor.getByRole("button", { name: "Turn off" }).click()
    const disable = page.getByRole("dialog", { name: "Turn off two-factor authentication" })
    await disable.getByLabel("Current password").fill(TEST_PASSWORD)
    await disable.getByRole("button", { name: "Turn off" }).click()
    await expect(page.getByText("Two-factor authentication is off.")).toBeVisible()
    await page.goto(ROUTES.ADMIN.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(page).toHaveURL(TWO_FACTOR_SETUP)

    const withoutCode = await openDevice({ browsers: { baseURL, browser }, email })
    await expect(withoutCode.page).toHaveURL(TWO_FACTOR_SETUP)
    await withoutCode.context.close()
  })

  test("an admin signs out one other device, then every other device, and stays signed in here", async ({
    authPage,
    baseURL,
    browser,
    page,
    request,
  }) => {
    const email = await signInAsNewAdminWithTwoFactor({ authPage, baseURL, browser, page, request })
    const firefox = await openDevice({ browsers: { baseURL, browser }, email, userAgent: FIREFOX_ON_WINDOWS })
    const iphone = await openDevice({ browsers: { baseURL, browser }, email, userAgent: SAFARI_ON_IPHONE })
    await expect(firefox.page).toHaveURL(ADMIN_HOME)
    await expect(iphone.page).toHaveURL(ADMIN_HOME)

    await openSettings({ page, authPage, tab: SETTINGS_TAB.SESSIONS })
    const sessions = section({ page, title: "Sessions" })
    await expect(sessions.getByRole("listitem")).toHaveCount(3)
    await sessions.getByRole("button", { name: "Sign out Firefox on Windows" }).click()
    await page
      .getByRole("alertdialog", { name: authSecurityMessages.sessions.revokeDialog.title.replace("{device}", "Firefox on Windows") })
      .getByRole("button", { name: "Sign out", exact: true })
      .click()
    await expect(page.getByText("That device is signed out.")).toBeVisible()
    await expect(sessions.getByRole("listitem")).toHaveCount(2)
    await expectSignedOut(firefox.page)
    await iphone.page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(iphone.page).toHaveURL(ADMIN_HOME)

    await sessions.getByRole("button", { name: "Sign out other devices" }).click()
    await page
      .getByRole("alertdialog", { name: authSecurityMessages.sessions.revokeOthersDialog.title })
      .getByRole("button", { name: "Sign out other devices" })
      .click()
    await expect(page.getByText("Every other device is signed out.")).toBeVisible()
    await expect(sessions.getByText("No other device is signed in.")).toBeVisible()
    await expectSignedOut(iphone.page)
    await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(page).toHaveURL(/\/admin\/settings/u)
    await firefox.context.close()
    await iphone.context.close()
  })
})

businessTest.describe("admin business settings", () => {
  businessTest("the admin saves the business profile, and uploads, replaces and removes its logo", async ({ appPage, originalBusinessProfile: original, page }) => {
    const suffix = crypto.randomUUID().slice(0, 8)
    const profile = {
      address: `${suffix} Example Street\n00-001 Warsaw`,
      name: `Example Studio ${suffix}`,
      supportEmail: `support.${suffix}@example.test`,
    }
    const fields = businessFields(page)
    await saveBusinessProfile({ page, profile })

    await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    await expect(fields.name).toHaveValue(profile.name)
    await expect(fields.supportEmail).toHaveValue(profile.supportEmail)
    await expect(fields.address).toHaveValue(profile.address)
    await saveBusinessProfile({ page, profile: original })

    const preview = page.getByRole("img", { name: logo.preview.replace("{name}", original.name) })
    await page.locator("input[type=file]").setInputFiles(LOGO_PNG)
    await page.getByRole("button", { name: SAVE_LOGO }).click()
    await expect(page.getByText(logo.uploaded)).toBeVisible()
    await expect(preview).toHaveAttribute("src", LOGO_SOURCE)
    await expect.poll(() => preview.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true)
    const first = (await preview.getAttribute("src")) ?? ""
    const served = await page.request.get(first)
    expect(served.status()).toBe(HTTP_STATUS.OK)
    expect(served.headers()["cache-control"]).toBe("public, max-age=31536000, immutable")

    await page.locator("input[type=file]").setInputFiles(LOGO_PNG)
    await page.getByRole("button", { name: logo.replace }).click()
    await expect(preview).not.toHaveAttribute("src", first)
    await expect(preview).toHaveAttribute("src", LOGO_SOURCE)
    const second = (await preview.getAttribute("src")) ?? ""
    expect((await page.request.get(second)).status()).toBe(HTTP_STATUS.OK)

    await page.getByRole("button", { name: logo.remove }).click()
    await page.getByRole("alertdialog", { name: logo.removeDialog.title }).getByRole("button", { name: logo.removeDialog.confirm }).click()
    await expect(page.getByText(logo.removed)).toBeVisible()
    await expect(preview).toHaveCount(0)
    await expect(page.getByRole("button", { name: logo.upload })).toBeVisible()
    await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    await expect(preview).toHaveCount(0)
  })
})
