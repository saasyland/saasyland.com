import type { APIRequestContext, Page } from "@playwright/test"

import { HTTP } from "~/src/modules/_core/constants/http"
import { SETTINGS } from "~/src/modules/_core/constants/settings"
import { THEME } from "~/src/modules/_core/constants/theme"
import type { Settings } from "~/src/modules/_core/types/settings"
import type { User } from "~/src/modules/user/user.types"

import { TEST_BACKUP_CODES, TEST_PASSWORD } from "~/e2e/data/accounts"
import type { E2e } from "~/e2e/e2e.types"
import { COLOR_SCHEMES, accessibilityViolations } from "~/e2e/fixtures/accessibility"
import { clientHeaders } from "~/e2e/fixtures/address"
import { expect, expireCookieCache, signInThroughTheApi, test } from "~/e2e/fixtures/auth"
import { cardTitled } from "~/e2e/fixtures/cards"
import { FIREFOX_ON_WINDOWS, SAFARI_ON_IPHONE, expectSignedOut, openDevice, openSignedInDevice } from "~/e2e/fixtures/devices"
import {
  expectChangeEmailConfirmation,
  expectDeleteAccountEmail,
  expectPasswordChangedEmail,
  expectVerificationEmail,
} from "~/e2e/fixtures/emails"
import { approveGitHub, githubId } from "~/e2e/fixtures/github"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { SERVER_FUNCTION_PATH, SESSION_FUNCTION, builtServerFunction, serverFunctionRequests } from "~/e2e/fixtures/server-functions"
import { signUpThroughTheApi } from "~/e2e/fixtures/sign-up"
import { totpCode } from "~/e2e/fixtures/totp"
import { turnOnTestTwoFactor } from "~/e2e/fixtures/two-factor"
import type { AuthPage } from "~/e2e/pages/auth-page"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import authErrors from "~/messages/en-US/auth.errors.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const NEW_PASSWORD = "SecuritySettings456!"
const VISITOR_IN_POLAND = { [HTTP.HEADER.COUNTRY]: "PL" }

const uniqueEmail = (label: string): string => `${label}.${crypto.randomUUID()}@example.test`

interface AccountSetup {
  readonly label: string
  readonly origin: string
  readonly page: Page
  readonly request: APIRequestContext
}

const createAccount = async ({ label, page, ...scope }: AccountSetup): Promise<string> => {
  const email = uniqueEmail(label)
  await page.context().setExtraHTTPHeaders({ ...clientHeaders(), ...VISITOR_IN_POLAND })
  await signUpThroughTheApi({ ...scope, email, page, password: TEST_PASSWORD })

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
  readonly tab: Settings["tab"]
}): Promise<void> => {
  await page.goto(`${ROUTES.APP.SETTINGS.INDEX}?tab=${tab}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await authPage.waitForAppReady()
  await waitForHydration(page.getByRole("tabpanel"))
}

const openSection = async ({ page, title }: { readonly page: Page; readonly title: string }): Promise<void> => {
  await page.getByRole("tab", { exact: true, name: title }).click()
  await expect(page.getByRole("heading", { exact: true, level: 2, name: title })).toBeVisible()
}

type KnownDevice = E2e["newDevice"] & {
  readonly email: User["select"]["email"]
  readonly origin: string
}

const openPageAfterSignIn = async ({ email, origin, path, ...device }: KnownDevice & { readonly path: string }): Promise<E2e["device"]> => {
  const opened = await openDevice(device)
  await opened.page.setExtraHTTPHeaders(clientHeaders())
  await signInThroughTheApi({ email, origin, request: opened.context.request })
  await opened.page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

  return opened
}

const openWorkspace = async (device: KnownDevice): Promise<E2e["device"]> => {
  const opened = await openPageAfterSignIn({ ...device, path: ROUTES.APP.INDEX })
  await expect(opened.page).toHaveURL(/\/app\/?$/u)

  return opened
}

const openBackupCodeForm = async (device: KnownDevice): Promise<E2e["device"]> => {
  const opened = await openPageAfterSignIn({ ...device, path: ROUTES.AUTH.TWO_FACTOR })
  await expect(opened.page).toHaveURL(/\/auth\/two-factor/u)
  await opened.authPage.waitForAppReady()
  await waitForHydration(opened.page.getByRole("main"))
  await opened.page.getByRole("button", { name: "Use a backup code instead" }).click()

  return opened
}

const signOut = async ({ authPage, page }: { readonly authPage: AuthPage; readonly page: Page }): Promise<void> => {
  await page.context().clearCookies()
  await authPage.gotoSignIn()
}

const changePassword = async (page: Page): Promise<void> => {
  const password = cardTitled({ page, title: "Security" })
  await password.getByLabel("Current password").fill(TEST_PASSWORD)
  await password.getByLabel("New password").fill(NEW_PASSWORD)
  await password.getByRole("button", { name: "Change password" }).click()
  await expect(page.getByText("Your password was changed, and every other device was signed out.")).toBeVisible()
}

const submitBackupCode = async ({ code, page }: { readonly code: string; readonly page: Page }): Promise<void> => {
  await page.getByRole("textbox", { name: "Backup code" }).fill(code)
  await page.getByTestId("two-factor-backup-submit-button").click()
}

test.describe("the devices of an account", () => {
  test("lists the account's devices by browser, system and country, this one first", async ({
    authPage,
    origin,
    browser,
    page,
    request,
  }, testInfo) => {
    const email = await createAccount({ label: "devices", origin, page, request })
    await using devices = new AsyncDisposableStack()
    devices.use(await openWorkspace({ browser, contextOptions: { userAgent: FIREFOX_ON_WINDOWS }, email, origin }))

    await openSettings({ authPage, page, tab: SETTINGS.TAB.SESSIONS })
    const sessions = cardTitled({ page, title: "Sessions" })
    await expect(sessions.getByRole("listitem")).toHaveCount(2)
    await expect(sessions.getByRole("listitem").first()).toContainText("This device")
    await expect(sessions.getByRole("listitem").first()).toContainText("Poland")
    await expect(sessions.getByText("Firefox on Windows", { exact: true })).toBeVisible()
    for (const colorScheme of COLOR_SCHEMES) {
      await page.emulateMedia({ colorScheme })
      expect(await accessibilityViolations(page)).toStrictEqual([])
      await page.screenshot({ fullPage: true, path: testInfo.outputPath(`settings-sessions-${colorScheme}.png`) })
    }
  })

  test("signs out one other device and leaves the rest signed in", async ({ authPage, origin, browser, page, request }) => {
    const email = await createAccount({ label: "one-device", origin, page, request })
    await using firefox = await openWorkspace({ browser, contextOptions: { userAgent: FIREFOX_ON_WINDOWS }, email, origin })
    await using iphone = await openWorkspace({ browser, contextOptions: { userAgent: SAFARI_ON_IPHONE }, email, origin })

    await openSettings({ authPage, page, tab: SETTINGS.TAB.SESSIONS })
    const sessions = cardTitled({ page, title: "Sessions" })
    await expect(sessions.getByRole("listitem")).toHaveCount(3)
    await sessions.getByRole("button", { name: "Sign out Firefox on Windows" }).click()
    await page
      .getByRole("alertdialog", { name: "Sign out Firefox on Windows?" })
      .getByRole("button", { exact: true, name: "Sign out" })
      .click()
    await expect(page.getByText("That device is signed out.")).toBeVisible()
    await expect(sessions.getByRole("listitem")).toHaveCount(2)
    await expectSignedOut({ page: firefox.page, path: ROUTES.APP.SETTINGS.INDEX })
    await iphone.page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(iphone.page).toHaveURL(/\/app\/?$/u)
  })

  test("signs out every other device and keeps this one signed in", async ({ authPage, origin, browser, page, request }) => {
    const email = await createAccount({ label: "other-devices", origin, page, request })
    await using firefox = await openWorkspace({ browser, contextOptions: { userAgent: FIREFOX_ON_WINDOWS }, email, origin })
    await using iphone = await openWorkspace({ browser, contextOptions: { userAgent: SAFARI_ON_IPHONE }, email, origin })

    await openSettings({ authPage, page, tab: SETTINGS.TAB.SESSIONS })
    const sessions = cardTitled({ page, title: "Sessions" })
    await sessions.getByRole("button", { name: "Sign out other devices" }).click()
    await page.getByRole("alertdialog", { name: "Sign out other devices?" }).getByRole("button", { name: "Sign out other devices" }).click()
    await expect(page.getByText("Every other device is signed out.")).toBeVisible()
    await expect(sessions.getByText("No other device is signed in.")).toBeVisible()
    await expectSignedOut({ page: firefox.page, path: ROUTES.APP.SETTINGS.INDEX })
    await expectSignedOut({ page: iphone.page, path: ROUTES.APP.SETTINGS.INDEX })
    await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(page).toHaveURL(/\/app\/settings/u)
  })
})

test.describe("the password of an account", () => {
  test("changes the password, which signs out every other device and sends an email", async ({
    authPage,
    origin,
    browser,
    page,
    request,
  }, testInfo) => {
    const email = await createAccount({ label: "password", origin, page, request })
    await using other = await openWorkspace({ browser, contextOptions: { userAgent: FIREFOX_ON_WINDOWS }, email, origin })

    await openSettings({ authPage, page, tab: SETTINGS.TAB.SECURITY })
    for (const colorScheme of COLOR_SCHEMES) {
      await page.emulateMedia({ colorScheme })
      expect(await accessibilityViolations(page)).toStrictEqual([])
      await page.screenshot({ fullPage: true, path: testInfo.outputPath(`settings-security-${colorScheme}.png`) })
    }

    await changePassword(page)
    await openSection({ page, title: "Sessions" })
    await expect(cardTitled({ page, title: "Sessions" }).getByRole("listitem")).toHaveCount(1)
    await expectPasswordChangedEmail({ recipient: email, request })

    await expectSignedOut({ page: other.page, path: ROUTES.APP.SETTINGS.INDEX })
  })

  test("signs in with the new password only, once it is changed", async ({ authPage, origin, page, request }) => {
    const email = await createAccount({ label: "new-password", origin, page, request })
    await openSettings({ authPage, page, tab: SETTINGS.TAB.SECURITY })
    await changePassword(page)

    await signOut({ authPage, page })
    await authPage.submitSignIn({ email })
    await expect(page.getByText(authErrors.INVALID_EMAIL_OR_PASSWORD)).toBeVisible()
    await authPage.submitSignIn({ email, password: NEW_PASSWORD })
    await expect(page).toHaveURL(/\/app\/?$/u)
  })
})

test.describe("the profile of an account", () => {
  test("changes the account's name, which the sidebar shows at once and keeps after a reload", async ({
    authPage,
    origin,
    page,
    request,
  }) => {
    await createAccount({ label: "rename", origin, page, request })
    const newName = `Renamed ${crypto.randomUUID().slice(0, 8)}`

    await openSettings({ authPage, page, tab: SETTINGS.TAB.PROFILE })
    const name = cardTitled({ page, title: "Profile" })
    await name.getByRole("textbox", { name: "Your name" }).fill(newName)
    const { id } = await builtServerFunction(SESSION_FUNCTION)
    const requests = serverFunctionRequests(page)
    await name.getByRole("button", { name: "Save" }).click()
    await expect(page.getByText("Name saved.")).toBeVisible()
    const account = page.getByRole("region", { name: "Your account" })
    await expect(account.getByText(newName, { exact: true })).toBeVisible()
    expect([...new Set(requests.map((url) => new URL(url).pathname))], "saving reads only the session again").toStrictEqual([
      `${SERVER_FUNCTION_PATH}${id}`,
    ])

    await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await authPage.waitForAppReady()
    await expect(cardTitled({ page, title: "Profile" }).getByRole("textbox", { name: "Your name" })).toHaveValue(newName)
  })

  test("changes the email: the old address confirms the change and the new address verifies it", async ({
    authPage,
    origin,
    page,
    request,
  }) => {
    const email = await createAccount({ label: "old-address", origin, page, request })
    const newEmail = uniqueEmail("new-address")

    await openSettings({ authPage, page, tab: SETTINGS.TAB.PROFILE })
    const address = cardTitled({ page, title: "Profile" })
    await expect(address.getByText(email, { exact: true })).toBeVisible()
    await address.getByRole("button", { name: "Change email" }).click()
    await address.getByRole("textbox", { name: "New email address" }).fill(newEmail)
    await address.getByRole("button", { name: "Send the link there" }).click()
    await expect(page.getByText(`a link to confirm the change is on its way to ${email}`, { exact: false })).toBeVisible()

    const confirmation = await expectChangeEmailConfirmation({ recipient: email, request })
    await page.goto(confirmation.toString(), {
      waitUntil: APP_NAVIGATION_WAIT_UNTIL,
    })
    await expect(page).toHaveURL(/\/app\/settings/u)
    const verification = await expectVerificationEmail({ recipient: newEmail, request })
    await page.goto(verification.toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(page).toHaveURL(/\/app\/settings/u)
    await authPage.waitForAppReady()
    await expect(cardTitled({ page, title: "Profile" }).getByText(newEmail, { exact: true })).toBeVisible()
    await expect(cardTitled({ page, title: "Profile" }).getByText("Verified", { exact: true })).toBeVisible()
  })

  test("deletes the account through the emailed link, after which its address no longer signs in", async ({
    authPage,
    origin,
    page,
    request,
  }, testInfo) => {
    const email = await createAccount({ label: "delete", origin, page, request })
    await openSettings({ authPage, page, tab: SETTINGS.TAB.ACCOUNT })
    for (const colorScheme of COLOR_SCHEMES) {
      await page.emulateMedia({ colorScheme })
      expect(await accessibilityViolations(page)).toStrictEqual([])
    }

    const deletion = cardTitled({ page, title: "Account" })

    await test.step("ask for the link that deletes the account", async () => {
      await deletion.getByRole("button", { name: "Delete account" }).click()
      const dialog = page.getByRole("dialog", { name: "Delete your account?" })
      await dialog.getByLabel("Current password").fill(TEST_PASSWORD)
      await dialog.getByRole("button", { name: "Email me the link" }).click()
      await expect(deletion.getByRole("status")).toContainText(`We sent a confirmation link to ${email}.`)
    })

    await test.step("open the link, which asks once more", async () => {
      const link = await expectDeleteAccountEmail({ recipient: email, request })
      await page.goto(link.toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      await authPage.waitForAppReady()
      await waitForHydration(page.getByRole("main"))
      await expect(page.getByRole("link", { name: "Settings" }).first()).toHaveAttribute("aria-current", "page")
      await expect(page.getByRole("heading", { level: 2, name: "Delete your account for good?" })).toBeVisible()
      for (const colorScheme of COLOR_SCHEMES) {
        await page.emulateMedia({ colorScheme })
        expect(await accessibilityViolations(page)).toStrictEqual([])
        await page.screenshot({ fullPage: true, path: testInfo.outputPath(`delete-account-${colorScheme}.png`) })
      }
    })

    await test.step("delete the account, whose address no longer signs in", async () => {
      await page.getByRole("button", { name: "Delete my account" }).click()
      await expect(page.getByText("Your account was deleted.")).toBeVisible()
      await expect(page).toHaveURL(/\/$/u)

      await authPage.submitSignIn({ email })
      await expect(page.getByText(authErrors.INVALID_EMAIL_OR_PASSWORD)).toBeVisible()
    })
  })
})

test.describe("two-factor authentication of an account", () => {
  test("turns on two-factor authentication with a code from the setup key, shows the backup codes to save, signs out every other device and asks for a code at the next sign-in", async ({
    authPage,
    origin,
    browser,
    page,
    request,
  }, testInfo) => {
    const email = await createAccount({ label: "two-factor", origin, page, request })
    await using other = await openWorkspace({ browser, contextOptions: { userAgent: FIREFOX_ON_WINDOWS }, email, origin })
    await openSettings({ authPage, page, tab: SETTINGS.TAB.SECURITY })
    const twoFactor = cardTitled({ page, title: "Security" })

    const setupKey = await test.step("turn it on with a code from the setup key", async () => {
      await expect(twoFactor.getByText("Off", { exact: true })).toBeVisible()
      await twoFactor.getByRole("button", { name: "Turn on" }).click()

      const dialog = page.getByRole("dialog", { name: "Turn on two-factor authentication" })
      await dialog.getByLabel("Current password").fill(TEST_PASSWORD)
      await dialog.getByRole("button", { name: "Continue" }).click()
      await expect(dialog.getByRole("img", { name: "QR code for your authenticator app" })).toBeVisible()
      const text = await dialog.locator("code").innerText()
      const secret = text.replaceAll(/\s/gu, "")
      await page.emulateMedia({ colorScheme: THEME.NAME.DARK })
      await dialog.screenshot({ path: testInfo.outputPath("two-factor-setup-dark.png") })
      await authPage.fillCode(totpCode({ secret }))
      await dialog.getByRole("button", { name: "Verify and turn on" }).click()

      return secret
    })

    await test.step("save the backup codes, and the other device is signed out", async () => {
      const codesDialog = page.getByRole("dialog", { name: "Save your backup codes" })
      await expect(codesDialog.getByRole("listitem")).toHaveCount(10)
      await expect(codesDialog.getByRole("link", { name: "Download" })).toHaveAttribute("download", /backup-codes\.txt$/u)
      await codesDialog.getByRole("button", { name: "I've saved them" }).click()
      await expect(page.getByText("Two-factor authentication is on, and every other device was signed out.")).toBeVisible()
      await expect(twoFactor.getByText("On", { exact: true })).toBeVisible()
      await expectSignedOut({ page: other.page, path: ROUTES.APP.SETTINGS.INDEX })
    })

    await test.step("the next sign-in asks for a code", async () => {
      await using withCode = await openSignedInDevice({ browser, email })
      await expect(withCode.page).toHaveURL(/\/auth\/two-factor/u)
      await withCode.authPage.waitForAppReady()
      await withCode.authPage.fillCode(totpCode({ secret: setupKey }))
      await withCode.authPage.twoFactorSubmitButton().click()
      await expect(withCode.page).toHaveURL(/\/app\/?$/u)
    })
  })

  test("creates new backup codes, which replace every old one", async ({ authPage, origin, browser, page, request }) => {
    const [oldCode] = TEST_BACKUP_CODES
    const email = await createTwoFactorAccount({ label: "new-codes", origin, page, request })
    await openSettings({ authPage, page, tab: SETTINGS.TAB.SECURITY })
    await cardTitled({ page, title: "Security" }).getByRole("button", { name: "New backup codes" }).click()
    const regenerate = page.getByRole("dialog", { name: "Create new backup codes" })
    await regenerate.getByLabel("Current password").fill(TEST_PASSWORD)
    await regenerate.getByRole("button", { name: "Create new codes" }).click()
    const codesDialog = page.getByRole("dialog", { name: "Save your backup codes" })
    await expect(codesDialog.getByRole("listitem")).toHaveCount(10)
    const newCodes = await codesDialog.getByRole("listitem").allInnerTexts()
    expect(newCodes).not.toContain(oldCode)
    await codesDialog.getByRole("button", { name: "I've saved them" }).click()

    const [newCode = ""] = newCodes
    await using device = await openBackupCodeForm({ browser, email, origin })
    await submitBackupCode({ code: oldCode, page: device.page })
    await expect(device.page.getByText(authErrors.INVALID_BACKUP_CODE)).toBeVisible()
    await submitBackupCode({ code: newCode, page: device.page })
    await expect(device.page).toHaveURL(/\/app\/?$/u)
  })

  test("signs in once with each backup code", async ({ origin, browser, page, request }) => {
    const [firstCode, secondCode] = TEST_BACKUP_CODES
    const email = await createTwoFactorAccount({ label: "backup-codes", origin, page, request })
    await using withBackupCode = await openBackupCodeForm({ browser, email, origin })
    await submitBackupCode({ code: firstCode, page: withBackupCode.page })
    await expect(withBackupCode.page).toHaveURL(/\/app\/?$/u)

    await using withUsedCode = await openBackupCodeForm({ browser, email, origin })
    await submitBackupCode({ code: firstCode, page: withUsedCode.page })
    await expect(withUsedCode.page.getByText(authErrors.INVALID_BACKUP_CODE)).toBeVisible()
    await expect(withUsedCode.page).toHaveURL(/\/auth\/two-factor/u)
    await submitBackupCode({ code: secondCode, page: withUsedCode.page })
    await expect(withUsedCode.page).toHaveURL(/\/app\/?$/u)
  })

  test("turns off two-factor authentication, after which the password alone signs in", async ({
    authPage,
    origin,
    browser,
    page,
    request,
  }) => {
    const email = await createTwoFactorAccount({ label: "two-factor-off", origin, page, request })
    await openSettings({ authPage, page, tab: SETTINGS.TAB.SECURITY })
    const twoFactor = cardTitled({ page, title: "Security" })
    await expect(twoFactor.getByText("On", { exact: true })).toBeVisible()
    await twoFactor.getByRole("button", { name: "Turn off" }).click()
    const disable = page.getByRole("dialog", { name: "Turn off two-factor authentication" })
    await disable.getByLabel("Current password").fill(TEST_PASSWORD)
    await disable.getByRole("button", { name: "Turn off" }).click()
    await expect(page.getByText("Two-factor authentication is off.")).toBeVisible()
    await expect(twoFactor.getByText("Off", { exact: true })).toBeVisible()

    await using withoutCode = await openSignedInDevice({ browser, email })
    await expect(withoutCode.page).toHaveURL(/\/app\/?$/u)
  })
})

test.describe("GitHub as a connected account", () => {
  test("connects GitHub from Settings and disconnects it after a confirmation", async ({ authPage, origin, page, request }) => {
    await createAccount({ label: "connected", origin, page, request })
    await approveGitHub({ identity: { email: uniqueEmail("github"), id: githubId(), name: "Octo Cat" }, page })
    await openSettings({ authPage, page, tab: SETTINGS.TAB.CONNECTED_ACCOUNTS })
    const accounts = cardTitled({ page, title: "Connected accounts" })
    const github = accounts.getByRole("listitem").filter({ hasText: "GitHub" })

    await test.step("connect GitHub, which returns to the settings", async () => {
      await expect(github).toContainText("Not connected")
      const leftForGitHub = page.waitForURL((url) => url.pathname !== ROUTES.APP.SETTINGS.INDEX, { waitUntil: "commit" })
      await github.getByRole("button", { name: "Connect GitHub" }).click()
      await leftForGitHub
      await expect(page).toHaveURL(/\/app\/settings\?tab=connected-accounts$/u)
      await authPage.waitForAppReady()
      await waitForHydration(accounts)
      await expect(github).toContainText("Connected")
    })

    await test.step("disconnect GitHub after a confirmation", async () => {
      const disconnect = github.getByRole("button", { name: "Disconnect GitHub" })
      const confirmDisconnect = page
        .getByRole("alertdialog", { name: "Disconnect GitHub?" })
        .getByRole("button", { exact: true, name: "Disconnect" })
      await disconnect.click()
      await confirmDisconnect.click()
      await expect(github).toContainText("Not connected")
      await expect(page.getByText("GitHub is disconnected.")).toBeVisible()
    })

    await openSection({ page, title: "Security" })
    await expect(cardTitled({ page, title: "Security" }).getByLabel("Current password")).toBeVisible()
  })

  test("signs a visitor in with GitHub and keeps it as the only way in until the account sets a password", async ({ authPage, page }) => {
    const githubEmail = uniqueEmail("github-only")
    await page.context().setExtraHTTPHeaders(clientHeaders())
    await authPage.gotoSignIn()
    await approveGitHub({ identity: { email: githubEmail, id: githubId(), name: "Git Hub" }, page })
    await authPage.oauthGitHubButton().click()
    await expect(page).toHaveURL(/\/app\/?$/u)
    await openSettings({ authPage, page, tab: SETTINGS.TAB.CONNECTED_ACCOUNTS })
    const accounts = cardTitled({ page, title: "Connected accounts" })
    const github = accounts.getByRole("listitem").filter({ hasText: "GitHub" })

    const security = cardTitled({ page, title: "Security" })

    await test.step("GitHub is the only way in, so it cannot be disconnected", async () => {
      await expect(github.getByRole("button", { name: "Disconnect GitHub" })).toHaveCount(0)
      await expect(accounts.getByText("This is the only way you sign in.", { exact: false })).toBeVisible()
      await openSection({ page, title: "Security" })
      await expect(security.getByText("Set a password first", { exact: false })).toBeVisible()
    })

    await test.step("set a password, after which GitHub can be disconnected", async () => {
      await expect(security.getByRole("heading", { exact: true, level: 3, name: "Set a password" })).toBeVisible()
      await security.getByLabel("New password").fill(NEW_PASSWORD)
      await security.getByRole("button", { name: "Set password" }).click()
      await expect(page.getByText("Your password was set, and every other device was signed out.")).toBeVisible()
      await openSection({ page, title: "Connected accounts" })
      await github.getByRole("button", { name: "Disconnect GitHub" }).click()
      await page.getByRole("alertdialog", { name: "Disconnect GitHub?" }).getByRole("button", { exact: true, name: "Disconnect" }).click()
      await expect(github).toContainText("Not connected")
    })

    await signOut({ authPage, page })
    await authPage.submitSignIn({ email: githubEmail, password: NEW_PASSWORD })
    await expect(page).toHaveURL(/\/app\/?$/u)
  })
})
