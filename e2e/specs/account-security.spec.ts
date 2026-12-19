import type { APIRequestContext, Browser, BrowserContext, Locator, Page } from "@playwright/test"

import { IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"

import { SETTINGS_TAB, type SettingsTab } from "~/src/data/auth"

import { TEST_BACKUP_CODES, TEST_PASSWORD } from "~/e2e/data/accounts"
import { accessibilityViolations, COLOR_SCHEMES } from "~/e2e/fixtures/accessibility"
import { ownAddress } from "~/e2e/fixtures/address"
import { expect, expireCookieCache, test } from "~/e2e/fixtures/auth"
import {
  expectChangeEmailConfirmation,
  expectDeleteAccountEmail,
  expectPasswordChangedEmail,
  expectVerificationEmail,
} from "~/e2e/fixtures/emails"
import { approveGitHub } from "~/e2e/fixtures/github"
import { signUpThroughTheApi } from "~/e2e/fixtures/sign-up"
import { totpCode } from "~/e2e/fixtures/totp"
import { signInThroughTheApi, turnOnTestTwoFactor } from "~/e2e/fixtures/two-factor"
import { AuthPage } from "~/e2e/pages"
import { APP_NAVIGATION_WAIT_UNTIL, RENDERED_LOCATION_KEY, recordRenderedLocations } from "~/e2e/pages/base-page"
import authErrors from "~/messages/en-US/auth.errors.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const DISCONNECT_SETTLE_MS = 3000
const NEW_PASSWORD = "SecuritySettings456!"
const COUNTRY = "PL"
const FIREFOX_ON_WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:145.0) Gecko/20100101 Firefox/145.0"
const SAFARI_ON_IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1"

const uniqueEmail = (label: string): string => `${label}.${crypto.randomUUID()}@example.test`

const clientHeaders = (): Record<string, string> => ({
  [IP_ADDRESS_HEADER]: ownAddress(),
  "CF-IPCountry": COUNTRY,
})

const section = ({ page, title }: { readonly page: Page; readonly title: string }): Locator =>
  page.locator("[data-slot=card]").filter({ has: page.getByRole("heading", { exact: true, level: 2, name: title }) })

interface AccountSetup {
  readonly baseURL: string | undefined
  readonly label: string
  readonly page: Page
  readonly request: APIRequestContext
}

const createAccount = async ({ baseURL, label, page, request }: AccountSetup): Promise<string> => {
  const email = uniqueEmail(label)
  await page.context().setExtraHTTPHeaders(clientHeaders())
  await signUpThroughTheApi({ email, origin: String(baseURL), page, password: TEST_PASSWORD, request })
  return email
}

const createTwoFactorAccount = async ({ page, request, ...setup }: AccountSetup): Promise<string> => {
  const email = await createAccount({ ...setup, page, request })
  await turnOnTestTwoFactor({ email, request })
  await expireCookieCache(page.context())
  return email
}

const openSettings = async ({
  authPage,
  page,
  tab,
}: {
  readonly authPage: AuthPage
  readonly page: Page
  readonly tab: SettingsTab
}): Promise<void> => {
  await page.goto(`/app/settings?tab=${tab}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await authPage.waitForAppReady()
  await authPage.waitForHydration(page.getByRole("tabpanel"))
}

const openSection = async ({ page, title }: { readonly page: Page; readonly title: string }): Promise<void> => {
  await page.getByRole("tab", { exact: true, name: title }).click()
  await expect(page.getByRole("heading", { exact: true, level: 2, name: title })).toBeVisible()
}

const signInWith = async ({
  email,
  page,
  password,
}: {
  readonly email: string
  readonly page: Page
  readonly password: string
}): Promise<void> => {
  const authPage = new AuthPage(page)
  await authPage.gotoSignIn()
  await authPage.emailField().fill(email)
  await authPage.passwordField().fill(password)
  await authPage.signInSubmitButton().click()
}

interface Device {
  readonly browser: Browser
  readonly userAgent?: string
}

interface SignedInDevice extends Device {
  readonly baseURL: string | undefined
  readonly email: string
}

const openDevice = async ({ browser, ...options }: Device): Promise<{ context: BrowserContext; page: Page }> => {
  const context = await browser.newContext({ extraHTTPHeaders: clientHeaders(), ...options })
  await context.addInitScript(recordRenderedLocations, RENDERED_LOCATION_KEY)
  return { context, page: await context.newPage() }
}

const openSignedInDevice = async ({ baseURL, email, ...device }: SignedInDevice): Promise<{ context: BrowserContext; page: Page }> => {
  const opened = await openDevice(device)
  await signInThroughTheApi({ email, origin: String(baseURL), request: opened.context.request })
  await opened.page.goto(ROUTES.APP.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(opened.page).toHaveURL(/\/app\/?$/u)
  return opened
}

const expectSignedOut = async (page: Page): Promise<void> => {
  await expireCookieCache(page.context())
  await page.goto("/app/settings", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(page).toHaveURL(/\/auth\/sign-in/u)
}

const signOut = async ({ authPage, page }: { readonly authPage: AuthPage; readonly page: Page }): Promise<void> => {
  await page.context().clearCookies()
  await authPage.gotoSignIn()
}

const openBackupCodeForm = async ({ baseURL, email, ...device }: SignedInDevice): Promise<{ context: BrowserContext; page: Page }> => {
  const opened = await openDevice(device)
  await signInThroughTheApi({ email, origin: String(baseURL), request: opened.context.request })
  await opened.page.goto(ROUTES.AUTH.TWO_FACTOR, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(opened.page).toHaveURL(/\/auth\/two-factor/u)
  const authPage = new AuthPage(opened.page)
  await authPage.waitForAppReady()
  await authPage.waitForHydration(opened.page.getByRole("main"))
  await opened.page.getByRole("button", { name: "Use a backup code instead" }).click()
  return opened
}

const changePassword = async (page: Page): Promise<void> => {
  const password = section({ page, title: "Security" })
  await password.getByLabel("Current password").fill(TEST_PASSWORD)
  await password.getByLabel("New password").fill(NEW_PASSWORD)
  await password.getByRole("button", { name: "Change password" }).click()
  await expect(page.getByText("Your password was changed, and every other device was signed out.")).toBeVisible()
}

const submitBackupCode = async ({ code, page }: { readonly code: string; readonly page: Page }): Promise<void> => {
  await page.getByRole("textbox", { name: "Backup code" }).fill(code)
  await page.getByTestId("two-factor-backup-submit-button").click()
}

const fillCode = async ({ code, page }: { readonly code: string; readonly page: Page }): Promise<void> => {
  await page.getByRole("textbox", { name: /code/iu }).first().fill(code)
}

test.describe("account security settings", () => {
  test("lists the account's devices by browser, system and country, this one first", async ({
    authPage,
    baseURL,
    browser,
    page,
    request,
  }, testInfo) => {
    const email = await createAccount({ baseURL, label: "devices", page, request })
    const other = await openSignedInDevice({ baseURL, browser, email, userAgent: FIREFOX_ON_WINDOWS })

    await openSettings({ page, authPage, tab: SETTINGS_TAB.SESSIONS })
    const sessions = section({ page, title: "Sessions" })
    await expect(sessions.getByRole("listitem")).toHaveCount(2)
    await expect(sessions.getByRole("listitem").first()).toContainText("This device")
    await expect(sessions.getByRole("listitem").first()).toContainText("Poland")
    await expect(sessions.getByText("Firefox on Windows", { exact: true })).toBeVisible()
    for (const colorScheme of COLOR_SCHEMES) {
      await page.emulateMedia({ colorScheme })
      expect(await accessibilityViolations(page)).toEqual([])
      await page.screenshot({ fullPage: true, path: testInfo.outputPath(`settings-sessions-${colorScheme}.png`) })
    }
    await other.context.close()
  })

  test("changes the password, which signs out every other device and sends an email", async ({
    authPage,
    baseURL,
    browser,
    page,
    request,
  }, testInfo) => {
    const email = await createAccount({ baseURL, label: "password", page, request })
    const other = await openSignedInDevice({ baseURL, browser, email, userAgent: FIREFOX_ON_WINDOWS })

    await openSettings({ page, authPage, tab: SETTINGS_TAB.SECURITY })
    for (const colorScheme of COLOR_SCHEMES) {
      await page.emulateMedia({ colorScheme })
      expect(await accessibilityViolations(page)).toEqual([])
      await page.screenshot({ fullPage: true, path: testInfo.outputPath(`settings-security-${colorScheme}.png`) })
    }
    await changePassword(page)
    await openSection({ page, title: "Sessions" })
    await expect(section({ page, title: "Sessions" }).getByRole("listitem")).toHaveCount(1)
    await expectPasswordChangedEmail({ request, recipient: email })

    await expectSignedOut(other.page)
    await other.context.close()
  })

  test("signs in with the new password only, once it is changed", async ({ authPage, baseURL, page, request }) => {
    const email = await createAccount({ baseURL, label: "new-password", page, request })
    await openSettings({ page, authPage, tab: SETTINGS_TAB.SECURITY })
    await changePassword(page)

    await signOut({ page, authPage })
    await signInWith({ email, page, password: TEST_PASSWORD })
    await expect(page.getByText(authErrors.invalidEmailOrPassword)).toBeVisible()
    await signInWith({ email, page, password: NEW_PASSWORD })
    await expect(page).toHaveURL(/\/app\/?$/u)
  })

  test("signs out one other device and leaves the rest signed in", async ({ authPage, baseURL, browser, page, request }) => {
    const email = await createAccount({ baseURL, label: "one-device", page, request })
    const firefox = await openSignedInDevice({ baseURL, browser, email, userAgent: FIREFOX_ON_WINDOWS })
    const iphone = await openSignedInDevice({ baseURL, browser, email, userAgent: SAFARI_ON_IPHONE })

    await openSettings({ page, authPage, tab: SETTINGS_TAB.SESSIONS })
    const sessions = section({ page, title: "Sessions" })
    await expect(sessions.getByRole("listitem")).toHaveCount(3)
    await sessions.getByRole("button", { name: "Sign out Firefox on Windows" }).click()
    await page
      .getByRole("alertdialog", { name: "Sign out Firefox on Windows?" })
      .getByRole("button", { name: "Sign out", exact: true })
      .click()
    await expect(page.getByText("That device is signed out.")).toBeVisible()
    await expect(sessions.getByRole("listitem")).toHaveCount(2)
    await expectSignedOut(firefox.page)
    await iphone.page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(iphone.page).toHaveURL(/\/app\/?$/u)
    await firefox.context.close()
    await iphone.context.close()
  })

  test("signs out every other device and keeps this one signed in", async ({ authPage, baseURL, browser, page, request }) => {
    const email = await createAccount({ baseURL, label: "other-devices", page, request })
    const firefox = await openSignedInDevice({ baseURL, browser, email, userAgent: FIREFOX_ON_WINDOWS })
    const iphone = await openSignedInDevice({ baseURL, browser, email, userAgent: SAFARI_ON_IPHONE })

    await openSettings({ page, authPage, tab: SETTINGS_TAB.SESSIONS })
    const sessions = section({ page, title: "Sessions" })
    await sessions.getByRole("button", { name: "Sign out other devices" }).click()
    await page.getByRole("alertdialog", { name: "Sign out other devices?" }).getByRole("button", { name: "Sign out other devices" }).click()
    await expect(page.getByText("Every other device is signed out.")).toBeVisible()
    await expect(sessions.getByText("No other device is signed in.")).toBeVisible()
    await expectSignedOut(firefox.page)
    await expectSignedOut(iphone.page)
    await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(page).toHaveURL(/\/app\/settings/u)
    await firefox.context.close()
    await iphone.context.close()
  })

  test("changes the account's name, which the sidebar shows at once and keeps after a reload", async ({
    authPage,
    baseURL,
    page,
    request,
  }) => {
    await createAccount({ baseURL, label: "rename", page, request })
    const newName = `Renamed ${crypto.randomUUID().slice(0, 8)}`

    await openSettings({ page, authPage, tab: SETTINGS_TAB.PROFILE })
    const name = section({ page, title: "Profile" })
    await name.getByRole("textbox", { name: "Your name" }).fill(newName)
    await name.getByRole("button", { name: "Save" }).click()
    await expect(page.getByText("Name saved.")).toBeVisible()
    const account = page.getByRole("region", { name: "Your account" })
    await expect(account.getByText(newName, { exact: true })).toBeVisible()

    await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await authPage.waitForAppReady()
    await expect(section({ page, title: "Profile" }).getByRole("textbox", { name: "Your name" })).toHaveValue(newName)
  })

  test("changes the email: the old address confirms the change and the new address verifies it", async ({
    authPage,
    baseURL,
    page,
    request,
  }) => {
    const email = await createAccount({ baseURL, label: "old-address", page, request })
    const newEmail = uniqueEmail("new-address")

    await openSettings({ page, authPage, tab: SETTINGS_TAB.PROFILE })
    const address = section({ page, title: "Profile" })
    await expect(address.getByText(email, { exact: true })).toBeVisible()
    await address.getByRole("button", { name: "Change email" }).click()
    await address.getByRole("textbox", { name: "New email address" }).fill(newEmail)
    await address.getByRole("button", { name: "Send the link there" }).click()
    await expect(page.getByText(`a link to confirm the change is on its way to ${email}`, { exact: false })).toBeVisible()

    await page.goto((await expectChangeEmailConfirmation({ request, recipient: email })).toString(), {
      waitUntil: APP_NAVIGATION_WAIT_UNTIL,
    })
    await expect(page).toHaveURL(/\/app\/settings/u)
    await page.goto((await expectVerificationEmail({ request, recipient: newEmail })).toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(page).toHaveURL(/\/app\/settings/u)
    await authPage.waitForAppReady()
    await expect(section({ page, title: "Profile" }).getByText(newEmail, { exact: true })).toBeVisible()
    await expect(section({ page, title: "Profile" }).getByText("Verified", { exact: true })).toBeVisible()
  })

  test("turns on two-factor authentication with a code from the setup key, shows the backup codes to save, and asks for a code at the next sign-in", async ({
    authPage,
    baseURL,
    browser,
    page,
    request,
  }, testInfo) => {
    const email = await createAccount({ baseURL, label: "two-factor", page, request })
    await openSettings({ page, authPage, tab: SETTINGS_TAB.SECURITY })
    const twoFactor = section({ page, title: "Security" })
    await expect(twoFactor.getByText("Off", { exact: true })).toBeVisible()
    await twoFactor.getByRole("button", { name: "Turn on" }).click()

    const dialog = page.getByRole("dialog", { name: "Turn on two-factor authentication" })
    await dialog.getByLabel("Current password").fill(TEST_PASSWORD)
    await dialog.getByRole("button", { name: "Continue" }).click()
    await expect(dialog.getByRole("img", { name: "QR code for your authenticator app" })).toBeVisible()
    const setupKey = (await dialog.locator("code").innerText()).replaceAll(/\s/gu, "")
    await page.emulateMedia({ colorScheme: "dark" })
    await dialog.screenshot({ path: testInfo.outputPath("two-factor-setup-dark.png") })
    await fillCode({ page, code: totpCode({ secret: setupKey }) })
    await dialog.getByRole("button", { name: "Verify and turn on" }).click()

    const codesDialog = page.getByRole("dialog", { name: "Save your backup codes" })
    await expect(codesDialog.getByRole("listitem")).toHaveCount(10)
    await expect(codesDialog.getByRole("link", { name: "Download" })).toHaveAttribute("download", /backup-codes\.txt$/u)
    await codesDialog.getByRole("button", { name: "I've saved them" }).click()
    await expect(twoFactor.getByText("On", { exact: true })).toBeVisible()

    const withCode = await openDevice({ browser })
    await signInWith({ email, page: withCode.page, password: TEST_PASSWORD })
    await expect(withCode.page).toHaveURL(/\/auth\/two-factor/u)
    await new AuthPage(withCode.page).waitForAppReady()
    await fillCode({ page: withCode.page, code: totpCode({ secret: setupKey }) })
    await withCode.page.getByTestId("two-factor-form-submit-button").click()
    await expect(withCode.page).toHaveURL(/\/app\/?$/u)
    await withCode.context.close()
  })

  test("creates new backup codes, which replace every old one", async ({ authPage, baseURL, browser, page, request }) => {
    const [oldCode] = TEST_BACKUP_CODES
    const email = await createTwoFactorAccount({ baseURL, label: "new-codes", page, request })
    await openSettings({ page, authPage, tab: SETTINGS_TAB.SECURITY })
    await section({ page, title: "Security" }).getByRole("button", { name: "New backup codes" }).click()
    const regenerate = page.getByRole("dialog", { name: "Create new backup codes" })
    await regenerate.getByLabel("Current password").fill(TEST_PASSWORD)
    await regenerate.getByRole("button", { name: "Create new codes" }).click()
    const codesDialog = page.getByRole("dialog", { name: "Save your backup codes" })
    await expect(codesDialog.getByRole("listitem")).toHaveCount(10)
    const newCodes = await codesDialog.getByRole("listitem").allInnerTexts()
    expect(newCodes).not.toContain(oldCode)
    await codesDialog.getByRole("button", { name: "I've saved them" }).click()

    const [newCode = ""] = newCodes
    const device = await openBackupCodeForm({ baseURL, browser, email })
    await submitBackupCode({ page: device.page, code: oldCode })
    await expect(device.page.getByText(authErrors.invalidBackupCode)).toBeVisible()
    await submitBackupCode({ page: device.page, code: newCode })
    await expect(device.page).toHaveURL(/\/app\/?$/u)
    await device.context.close()
  })

  test("signs in once with each backup code", async ({ baseURL, browser, page, request }) => {
    const [firstCode, secondCode] = TEST_BACKUP_CODES
    const email = await createTwoFactorAccount({ baseURL, label: "backup-codes", page, request })
    const withBackupCode = await openBackupCodeForm({ baseURL, browser, email })
    await submitBackupCode({ page: withBackupCode.page, code: firstCode })
    await expect(withBackupCode.page).toHaveURL(/\/app\/?$/u)
    await withBackupCode.context.close()

    const withUsedCode = await openBackupCodeForm({ baseURL, browser, email })
    await submitBackupCode({ page: withUsedCode.page, code: firstCode })
    await expect(withUsedCode.page.getByText(authErrors.invalidBackupCode)).toBeVisible()
    await expect(withUsedCode.page).toHaveURL(/\/auth\/two-factor/u)
    await submitBackupCode({ page: withUsedCode.page, code: secondCode })
    await expect(withUsedCode.page).toHaveURL(/\/app\/?$/u)
    await withUsedCode.context.close()
  })

  test("turns off two-factor authentication, after which the password alone signs in", async ({
    authPage,
    baseURL,
    browser,
    page,
    request,
  }) => {
    const email = await createTwoFactorAccount({ baseURL, label: "two-factor-off", page, request })
    await openSettings({ page, authPage, tab: SETTINGS_TAB.SECURITY })
    const twoFactor = section({ page, title: "Security" })
    await expect(twoFactor.getByText("On", { exact: true })).toBeVisible()
    await twoFactor.getByRole("button", { name: "Turn off" }).click()
    const disable = page.getByRole("dialog", { name: "Turn off two-factor authentication" })
    await disable.getByLabel("Current password").fill(TEST_PASSWORD)
    await disable.getByRole("button", { name: "Turn off" }).click()
    await expect(page.getByText("Two-factor authentication is off.")).toBeVisible()
    await expect(twoFactor.getByText("Off", { exact: true })).toBeVisible()

    const withoutCode = await openDevice({ browser })
    await signInWith({ email, page: withoutCode.page, password: TEST_PASSWORD })
    await expect(withoutCode.page).toHaveURL(/\/app\/?$/u)
    await withoutCode.context.close()
  })

  test("connects GitHub from Settings and disconnects it after a confirmation", async ({ authPage, baseURL, page, request }) => {
    await createAccount({ baseURL, label: "connected", page, request })
    await approveGitHub({ page, identity: { email: uniqueEmail("github"), id: Math.floor(Math.random() * 1e9) + 1, name: "Octo Cat" } })
    await openSettings({ page, authPage, tab: SETTINGS_TAB.CONNECTED_ACCOUNTS })
    const accounts = section({ page, title: "Connected accounts" })
    const github = accounts.getByRole("listitem").filter({ hasText: "GitHub" })
    await expect(github).toContainText("Not connected")
    const leftForGitHub = page.waitForURL((url) => url.pathname !== "/app/settings", { waitUntil: "commit" })
    await github.getByRole("button", { name: "Connect GitHub" }).click()
    await leftForGitHub
    await expect(page).toHaveURL(/\/app\/settings\?tab=connected-accounts$/u)
    await authPage.waitForAppReady()
    await authPage.waitForHydration(accounts)
    await expect(github).toContainText("Connected")
    const disconnect = github.getByRole("button", { name: "Disconnect GitHub" })
    const confirmDisconnect = page
      .getByRole("alertdialog", { name: "Disconnect GitHub?" })
      .getByRole("button", { name: "Disconnect", exact: true })
    await expect(async () => {
      if (!(await confirmDisconnect.isVisible()) && (await disconnect.isVisible())) {
        await disconnect.click()
      }
      await confirmDisconnect.click({ timeout: DISCONNECT_SETTLE_MS })
      await expect(github).toContainText("Not connected", { timeout: DISCONNECT_SETTLE_MS })
    }).toPass()
    await expect(page.getByText("GitHub is disconnected.")).toBeVisible()
    await openSection({ page, title: "Security" })
    await expect(section({ page, title: "Security" }).getByLabel("Current password")).toBeVisible()
  })

  test("signs a visitor in with GitHub and keeps it as the only way in until the account sets a password", async ({ authPage, page }) => {
    const githubEmail = uniqueEmail("github-only")
    await page.context().setExtraHTTPHeaders(clientHeaders())
    await authPage.gotoSignIn()
    await approveGitHub({ page, identity: { email: githubEmail, id: Math.floor(Math.random() * 1e9) + 1, name: "Git Hub" } })
    await authPage.oauthGitHubButton().click()
    await expect(page).toHaveURL(/\/app\/?$/u)
    await openSettings({ page, authPage, tab: SETTINGS_TAB.CONNECTED_ACCOUNTS })
    const accounts = section({ page, title: "Connected accounts" })
    const github = accounts.getByRole("listitem").filter({ hasText: "GitHub" })
    await expect(github.getByRole("button", { name: "Disconnect GitHub" })).toHaveCount(0)
    await expect(accounts.getByText("This is the only way you sign in.", { exact: false })).toBeVisible()
    await openSection({ page, title: "Security" })
    const security = section({ page, title: "Security" })
    await expect(security.getByText("Set a password first", { exact: false })).toBeVisible()

    await expect(security.getByRole("heading", { exact: true, level: 3, name: "Set a password" })).toBeVisible()
    await security.getByLabel("New password").fill(NEW_PASSWORD)
    await security.getByRole("button", { name: "Set password" }).click()
    await expect(page.getByText("Your password was set, and every other device was signed out.")).toBeVisible()
    await openSection({ page, title: "Connected accounts" })
    await github.getByRole("button", { name: "Disconnect GitHub" }).click()
    await page.getByRole("alertdialog", { name: "Disconnect GitHub?" }).getByRole("button", { name: "Disconnect", exact: true }).click()
    await expect(github).toContainText("Not connected")

    await signOut({ page, authPage })
    await signInWith({ email: githubEmail, page, password: NEW_PASSWORD })
    await expect(page).toHaveURL(/\/app\/?$/u)
  })

  test("deletes the account through the emailed link, after which its address no longer signs in", async ({
    authPage,
    baseURL,
    page,
    request,
  }, testInfo) => {
    const email = await createAccount({ baseURL, label: "delete", page, request })
    await openSettings({ page, authPage, tab: SETTINGS_TAB.ACCOUNT })
    for (const colorScheme of COLOR_SCHEMES) {
      await page.emulateMedia({ colorScheme })
      expect(await accessibilityViolations(page)).toEqual([])
    }
    const deletion = section({ page, title: "Account" })
    await deletion.getByRole("button", { name: "Delete account" }).click()
    const dialog = page.getByRole("dialog", { name: "Delete your account?" })
    await dialog.getByLabel("Current password").fill(TEST_PASSWORD)
    await dialog.getByRole("button", { name: "Email me the link" }).click()
    await expect(deletion.getByRole("status")).toContainText(`We sent a confirmation link to ${email}.`)

    await page.goto((await expectDeleteAccountEmail({ request, recipient: email })).toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await authPage.waitForAppReady()
    await authPage.waitForHydration(page.getByRole("main"))
    await expect(page.getByRole("link", { name: "Settings" }).first()).toHaveAttribute("aria-current", "page")
    await expect(page.getByRole("heading", { level: 2, name: "Delete your account for good?" })).toBeVisible()
    for (const colorScheme of COLOR_SCHEMES) {
      await page.emulateMedia({ colorScheme })
      expect(await accessibilityViolations(page)).toEqual([])
      await page.screenshot({ fullPage: true, path: testInfo.outputPath(`delete-account-${colorScheme}.png`) })
    }
    await page.getByRole("button", { name: "Delete my account" }).click()
    await expect(page.getByText("Your account was deleted.")).toBeVisible()
    await expect(page).toHaveURL(/\/$/u)

    await signInWith({ email, page, password: TEST_PASSWORD })
    await expect(page.getByText(authErrors.invalidEmailOrPassword)).toBeVisible()
  })
})
