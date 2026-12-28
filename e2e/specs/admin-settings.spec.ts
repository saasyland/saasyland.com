import type { APIRequestContext, Browser, Locator, Page } from "@playwright/test"
import { isDeepStrictEqual } from "node:util"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { SETTINGS } from "~/src/modules/_core/constants/settings"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import type { Settings } from "~/src/modules/_core/types/settings"
import { BUSINESS_PROFILE } from "~/src/modules/business-profile/business-profile.constants"
import type { BusinessProfile } from "~/src/modules/business-profile/business-profile.types"
import type { User } from "~/src/modules/user/user.types"

import { TEST_ADMIN, TEST_PASSWORD } from "~/e2e/data/accounts"
import type { E2e } from "~/e2e/e2e.types"
import { ADMIN_HOME, expect, expireCookieCache, signInThroughTheApi, test } from "~/e2e/fixtures/auth"
import { cardTitled } from "~/e2e/fixtures/cards"
import { FIREFOX_ON_WINDOWS, SAFARI_ON_IPHONE, expectSignedOut, openSignedInDevice } from "~/e2e/fixtures/devices"
import { expectPasswordChangedEmail } from "~/e2e/fixtures/emails"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { confirmAfterSignIn } from "~/e2e/fixtures/sign-up"
import { totpCode } from "~/e2e/fixtures/totp"
import { turnOnTestTwoFactor } from "~/e2e/fixtures/two-factor"
import { createUser } from "~/e2e/fixtures/users"
import type { AuthPage } from "~/e2e/pages/auth-page"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import authErrors from "~/messages/en-US/auth.errors.json" with { type: "json" }
import authSecurityMessages from "~/messages/en-US/auth.security.json" with { type: "json" }
import settingsMessages from "~/messages/en-US/pages.admin.settings.json" with { type: "json" }
import twoFactorSetupMessages from "~/messages/en-US/pages.auth.two-factor-setup.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const { business, logo } = settingsMessages

const NEW_PASSWORD = "AdminSettings456!"
const BACKUP_CODE_COUNT = 10
const LOGO_PNG = {
  buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAECAYAAACzzX7wAAAAEklEQVR4nGO4aWDwHx9moL0CAEhyRwG9n2cfAAAAAElFTkSuQmCC", "base64"),
  mimeType: BUSINESS_PROFILE.LOGO.STORED_TYPES.png,
  name: "logo.png",
}

const SAVE_LOGO = new RegExp(`^(?:${logo.upload}|${logo.replace})$`, "u")

const LOGO_SOURCE = new RegExp(`^${STATIC_FILES.PATH_PREFIX.BUSINESS_LOGO}/[\\da-f-]{36}\\.(?:webp|png)$`, "u")

const TWO_FACTOR_SETUP = /\/auth\/two-factor-setup(?:\?.*)?$/u

const businessFields = (page: Page): Record<keyof BusinessProfile["updateBusinessProfile"], Locator> => ({
  address: page.getByRole("textbox", { name: business.address }),
  name: page.getByRole("textbox", { name: business.name }),
  supportEmail: page.getByRole("textbox", { name: business.supportEmail }),
})

const saveBusinessProfile = async ({
  page,
  profile,
}: {
  readonly page: Page
  readonly profile: BusinessProfile["updateBusinessProfile"]
}): Promise<void> => {
  const fields = businessFields(page)
  await fields.name.fill(profile.name)
  await fields.supportEmail.fill(profile.supportEmail)
  await fields.address.fill(profile.address)
  await page.getByRole("button", { name: business.save }).click()
  await expect(page.getByText(business.saved)).toBeVisible()
}

const readBusinessProfile = async (page: Page): Promise<BusinessProfile["updateBusinessProfile"]> => {
  const fields = businessFields(page)

  return {
    address: await fields.address.inputValue(),
    name: await fields.name.inputValue(),
    supportEmail: await fields.supportEmail.inputValue(),
  }
}

const BUSINESS_SETTINGS = `${ROUTES.ADMIN.SETTINGS}?tab=${SETTINGS.TAB.BUSINESS}`

const businessTest = test.extend<{ originalBusinessProfile: BusinessProfile["updateBusinessProfile"] }>({
  originalBusinessProfile: async ({ appPage, authPage, page }, runWith) => {
    await authPage.signIn(TEST_ADMIN.email)
    await expect(page).toHaveURL(ADMIN_HOME)
    await appPage.open(BUSINESS_SETTINGS)
    const original = await readBusinessProfile(page)

    await runWith(original)

    await appPage.open(BUSINESS_SETTINGS)
    if (isDeepStrictEqual(await readBusinessProfile(page), original)) {
      return
    }

    await saveBusinessProfile({ page, profile: original })
  },
})

interface NewAdmin {
  readonly authPage: AuthPage
  readonly browser: Browser
  readonly origin: string
  readonly page: Page
  readonly request: APIRequestContext
}

const addAdmin = async ({ browser, origin }: Pick<NewAdmin, "browser" | "origin">): Promise<string> => {
  const context = await browser.newContext()
  await signInThroughTheApi({ email: TEST_ADMIN.email, origin, request: context.request })
  const { email } = await createUser({ name: "Settings Admin", origin, request: context.request, role: AUTH.ROLE.ADMIN })
  await context.close()

  return email
}

const signInAsNewAdmin = async ({ authPage, browser, origin, page, request }: NewAdmin): Promise<string> => {
  const email = await addAdmin({ browser, origin })
  await authPage.submitSignIn({ email })
  await confirmAfterSignIn({ authPage, email, page, request })
  await expect(page).toHaveURL(TWO_FACTOR_SETUP)

  return email
}

const signInAsNewAdminWithTwoFactor = async (newAdmin: NewAdmin): Promise<string> => {
  const { page, request } = newAdmin
  const email = await signInAsNewAdmin(newAdmin)
  await turnOnTestTwoFactor({ email, request })
  await expireCookieCache(page.context())
  await page.goto(ROUTES.ADMIN.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(page).toHaveURL(ADMIN_HOME)

  return email
}

const openAdminDevice = async ({
  browser,
  email,
  userAgent,
}: {
  readonly browser: Browser
  readonly email: User["select"]["email"]
  readonly userAgent: string
}): Promise<E2e["device"]> => {
  const device = await openSignedInDevice({ browser, contextOptions: { userAgent }, email })
  await device.authPage.completeTwoFactor()
  await expect(device.page).toHaveURL(ADMIN_HOME)

  return device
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
  await authPage.open(`${ROUTES.ADMIN.SETTINGS}?tab=${tab}`)
  await waitForHydration(page.getByRole("tabpanel"))
}

test.describe("admin security settings", () => {
  test("an admin changes their password with the current one, and only the new password signs them in", async ({
    authPage,
    browser,
    origin,
    page,
    request,
  }) => {
    const email = await signInAsNewAdminWithTwoFactor({ authPage, browser, origin, page, request })
    await openSettings({ authPage, page, tab: SETTINGS.TAB.SECURITY })

    const password = cardTitled({ page, title: "Security" })
    await password.getByLabel("Current password").fill(TEST_PASSWORD)
    await password.getByLabel("New password").fill(NEW_PASSWORD)
    await password.getByRole("button", { name: "Change password" }).click()
    await expect(page.getByText("Your password was changed, and every other device was signed out.")).toBeVisible()
    await expectPasswordChangedEmail({ recipient: email, request })

    await page.context().clearCookies()
    await authPage.submitSignIn({ email, password: TEST_PASSWORD })
    await expect(page.getByText(authErrors.invalidEmailOrPassword)).toBeVisible()
    await authPage.submitSignIn({ email, password: NEW_PASSWORD })
    await authPage.completeTwoFactor()
    await expect(page).toHaveURL(ADMIN_HOME)
  })

  test("a new admin is sent from the console to the two-factor step, turns it on with a code, lands on the page they opened without a reload, and is sent back after turning it off", async ({
    authPage,
    browser,
    origin,
    page,
    request,
  }) => {
    const email = await signInAsNewAdmin({ authPage, browser, origin, page, request })

    await test.step("the console sends the new admin to the two-factor step, whatever page they open", async () => {
      await authPage.waitForAppReady()
      await expect(page.getByRole("heading", { level: 1, name: twoFactorSetupMessages.title })).toBeVisible()
      const { needs } = twoFactorSetupMessages
      await expect(page.getByRole("main").getByRole("listitem")).toHaveText([needs.app, needs.password, needs.codes])
      await page.goto(ROUTES.ADMIN.USERS.ALL, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      await expect(page).toHaveURL(
        (url) => url.pathname === ROUTES.AUTH.TWO_FACTOR_SETUP && url.searchParams.get("redirect") === ROUTES.ADMIN.USERS.ALL,
      )
      await authPage.waitForAppReady()
      await waitForHydration(page.getByRole("main"))
      await page.getByRole("button", { name: twoFactorSetupMessages.start }).click()
    })

    const setupKey = await test.step("turn it on with a code from the authenticator app", async () => {
      const dialog = page.getByRole("dialog", { name: "Turn on two-factor authentication" })
      await dialog.getByLabel("Current password").fill(TEST_PASSWORD)
      await dialog.getByRole("button", { name: "Continue" }).click()
      await expect(dialog.getByRole("img", { name: "QR code for your authenticator app" })).toBeVisible()
      await expect(dialog.getByRole("textbox", { name: /code/iu })).toBeFocused()
      const text = await dialog.locator("code").innerText()
      const secret = text.replaceAll(/\s/gu, "")
      await authPage.fillCode(totpCode({ secret }))
      await dialog.getByRole("button", { name: "Verify and turn on" }).click()

      return secret
    })

    await test.step("save the backup codes, and the page they opened shows without a reload", async () => {
      const codesDialog = page.getByRole("dialog", { name: "Save your backup codes" })
      await expect(codesDialog.getByRole("listitem")).toHaveCount(BACKUP_CODE_COUNT)
      await page.evaluate(() => {
        document.documentElement.dataset["e2eKept"] = "true"
      })
      await codesDialog.getByRole("button", { name: "I've saved them" }).click()
      await expect(page).toHaveURL(ROUTES.ADMIN.USERS.ALL)
      await expect(page.getByText(authSecurityMessages.twoFactor.consoleOpen)).toBeVisible()
      await expect(page.locator("html")).toHaveAttribute("data-e2e-kept", "true")
    })

    await test.step("a second device signs in with a code", async () => {
      const withCode = await openSignedInDevice({ browser, email })
      await expect(withCode.page).toHaveURL(/\/auth\/two-factor/u)
      await withCode.authPage.waitForAppReady()
      await withCode.authPage.fillCode(totpCode({ secret: setupKey }))
      await withCode.page.getByTestId("two-factor-form-submit-button").click()
      await expect(withCode.page).toHaveURL(ADMIN_HOME)
      await withCode.context.close()
    })

    await test.step("turn it off, and the console sends every device back to the two-factor step", async () => {
      await openSettings({ authPage, page, tab: SETTINGS.TAB.SECURITY })
      const consoleTwoFactor = cardTitled({ page, title: "Security" })
      await consoleTwoFactor.getByRole("button", { name: "Turn off" }).click()
      const disable = page.getByRole("dialog", { name: "Turn off two-factor authentication" })
      await disable.getByLabel("Current password").fill(TEST_PASSWORD)
      await disable.getByRole("button", { name: "Turn off" }).click()
      await expect(page.getByText("Two-factor authentication is off.")).toBeVisible()
      await page.goto(ROUTES.ADMIN.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      await expect(page).toHaveURL(TWO_FACTOR_SETUP)

      const withoutCode = await openSignedInDevice({ browser, email })
      await expect(withoutCode.page).toHaveURL(TWO_FACTOR_SETUP)
      await withoutCode.context.close()
    })
  })

  test("an admin signs out one other device, then every other device, and stays signed in here", async ({
    authPage,
    browser,
    origin,
    page,
    request,
  }) => {
    const email = await signInAsNewAdminWithTwoFactor({ authPage, browser, origin, page, request })
    const firefox = await openAdminDevice({ browser, email, userAgent: FIREFOX_ON_WINDOWS })
    const iphone = await openAdminDevice({ browser, email, userAgent: SAFARI_ON_IPHONE })

    await openSettings({ authPage, page, tab: SETTINGS.TAB.SESSIONS })
    const sessions = cardTitled({ page, title: "Sessions" })

    await test.step("sign out one device, and the other stays signed in", async () => {
      await expect(sessions.getByRole("listitem")).toHaveCount(3)
      await sessions.getByRole("button", { name: "Sign out Firefox on Windows" }).click()
      await page
        .getByRole("alertdialog", { name: authSecurityMessages.sessions.revokeDialog.title.replace("{device}", "Firefox on Windows") })
        .getByRole("button", { exact: true, name: "Sign out" })
        .click()
      await expect(page.getByText("That device is signed out.")).toBeVisible()
      await expect(sessions.getByRole("listitem")).toHaveCount(2)
      await expectSignedOut({ page: firefox.page, path: ROUTES.ADMIN.INDEX })
      await iphone.page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      await expect(iphone.page).toHaveURL(ADMIN_HOME)
    })

    await test.step("sign out every other device, and this one stays signed in", async () => {
      await sessions.getByRole("button", { name: "Sign out other devices" }).click()
      await page
        .getByRole("alertdialog", { name: authSecurityMessages.sessions.revokeOthersDialog.title })
        .getByRole("button", { name: "Sign out other devices" })
        .click()
      await expect(page.getByText("Every other device is signed out.")).toBeVisible()
      await expect(sessions.getByText("No other device is signed in.")).toBeVisible()
      await expectSignedOut({ page: iphone.page, path: ROUTES.ADMIN.INDEX })
      await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      await expect(page).toHaveURL(/\/admin\/settings/u)
    })

    await firefox.context.close()
    await iphone.context.close()
  })
})

businessTest.describe("admin business settings", () => {
  businessTest(
    "the admin saves the business profile, and uploads, replaces and removes its logo",
    async ({ appPage, originalBusinessProfile: original, page }) => {
      await test.step("save the business profile, which stays after a reload, and put the original back", async () => {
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
      })

      const preview = page.getByRole("img", { name: logo.preview.replace("{name}", original.name) })

      const firstLogo = await test.step("upload a logo, which is served from a permanent address", async () => {
        await page.locator("input[type=file]").setInputFiles(LOGO_PNG)
        await page.getByRole("button", { name: SAVE_LOGO }).click()
        await expect(page.getByText(logo.uploaded)).toBeVisible()
        await expect(preview).toHaveAttribute("src", LOGO_SOURCE)
        await expect.poll(() => preview.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true)
        const source = (await preview.getAttribute("src")) ?? ""
        const served = await page.request.get(source)
        expect(served.status()).toBe(HTTP.STATUS.OK)
        expect(served.headers()["cache-control"]).toBe("public, max-age=31536000, immutable")

        return source
      })

      await test.step("replace the logo, which gets an address of its own", async () => {
        await page.locator("input[type=file]").setInputFiles(LOGO_PNG)
        await page.getByRole("button", { name: logo.replace }).click()
        await expect(preview).not.toHaveAttribute("src", firstLogo)
        await expect(preview).toHaveAttribute("src", LOGO_SOURCE)
        const source = (await preview.getAttribute("src")) ?? ""
        const response = await page.request.get(source)
        expect(response.status()).toBe(HTTP.STATUS.OK)
      })

      await test.step("remove the logo, which stays removed after a reload", async () => {
        await page.getByRole("button", { name: logo.remove }).click()
        await page
          .getByRole("alertdialog", { name: logo.removeDialog.title })
          .getByRole("button", { name: logo.removeDialog.confirm })
          .click()
        await expect(page.getByText(logo.removed)).toBeVisible()
        await expect(preview).toHaveCount(0)
        await expect(page.getByRole("button", { name: logo.upload })).toBeVisible()
        await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
        await appPage.waitForAppReady()
        await expect(page.getByRole("button", { name: logo.upload })).toBeVisible()
        await expect(preview).toHaveCount(0)
      })
    },
  )
})
