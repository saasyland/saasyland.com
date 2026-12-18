import type { Page } from "@playwright/test"

import { SETTINGS_TAB, SETTINGS_TABS, type SettingsTab } from "~/src/data/auth"
import { ROLES } from "~/src/integrations/better-auth/auth.access"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import { ROUTES } from "~/src/routes"
import { TEST_ACCOUNTS } from "~/e2e/data/accounts"
import { SMALL_PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { expect, test } from "~/e2e/fixtures/auth"
import { sidewaysOverflow } from "~/e2e/fixtures/sideways-overflow"
import type { AuthPage, BasePage } from "~/e2e/pages"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import authSecurityMessages from "~/messages/en-US/auth.security.json" with { type: "json" }
import settingsMessages from "~/messages/en-US/components.custom.settings.json" with { type: "json" }

const [admin, customer] = TEST_ACCOUNTS

const SMALL_PHONE_LOCALES = ["en-US", "de-DE", "pl-PL"] as const satisfies readonly SupportedLocale[]

const WORKSPACE_SECTIONS = SETTINGS_TABS.filter((section) => section !== SETTINGS_TAB.BUSINESS)

const SMALL_PHONE_PAGES = [
  { account: customer, address: ROUTES.APP.SETTINGS.INDEX, sections: WORKSPACE_SECTIONS },
  { account: admin, address: ROUTES.ADMIN.SETTINGS, sections: SETTINGS_TABS },
] as const

const CARD_EDGE_TOLERANCE_PX = 1

const titleOf = (section: SettingsTab): string => settingsMessages.sections[section].title

const sectionCard = ({ page, section }: { readonly page: Page; readonly section: SettingsTab }) =>
  page.locator("[data-slot=card]").filter({ has: page.getByRole("heading", { exact: true, level: 2, name: titleOf(section) }) })

const addressOf = ({ page, section }: { readonly page: string; readonly section: SettingsTab }): string => (section === SETTINGS_TAB.PROFILE ? page : `${page}?tab=${section}`)

const expectSection = async ({ page, section }: { readonly page: Page; readonly section: SettingsTab }): Promise<void> => {
  await expect(page.getByRole("heading", { exact: true, level: 2, name: titleOf(section) })).toBeVisible()
  await expect(page.getByRole("tab", { exact: true, name: titleOf(section) })).toHaveAttribute("aria-selected", "true")
}

const signInAs = async ({ authPage, email, page }: { readonly authPage: AuthPage; readonly email: string; readonly page: Page }): Promise<void> => {
  await authPage.signIn(email)
  await expect(page).not.toHaveURL(/\/auth\//u)
}

const openSection = async ({ address, appPage, page }: { readonly address: string; readonly appPage: BasePage; readonly page: Page }): Promise<void> => {
  await page.goto(address, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
}

const expectFitsSmallPhone = async (page: Page): Promise<void> => {
  expect(await sidewaysOverflow(page)).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  const overhang = await page.getByRole("tabpanel").evaluate((panel) => {
    const card = panel.querySelector("[data-slot=card]")
    return (card?.getBoundingClientRect().right ?? 0) - panel.getBoundingClientRect().right
  })
  expect(overhang).toBeLessThanOrEqual(CARD_EDGE_TOLERANCE_PX)
  const clipped = await page.getByRole("tablist").evaluate((menu, tolerance) => {
    const edges = menu.getBoundingClientRect()
    return [...menu.querySelectorAll("[role=tab]")]
      .filter((tab) => {
        const box = tab.getBoundingClientRect()
        return box.left < edges.left - tolerance || box.right > edges.right + tolerance || tab.scrollWidth > tab.clientWidth
      })
      .map((tab) => tab.textContent)
  }, CARD_EDGE_TOLERANCE_PX)
  expect(clipped).toEqual([])
  expect(await page.getByRole("tablist").evaluate((menu) => menu.scrollWidth - menu.clientWidth)).toBeLessThanOrEqual(0)
}

test.describe("settings sections", () => {
  test("the workspace lists Profile, Preferences, Security, Sessions, Connected accounts and Account", async ({ appPage, authPage, page }) => {
    await signInAs({ authPage, page, email: customer.email })
    await openSection({ appPage, page, address: ROUTES.APP.SETTINGS.INDEX })

    await expect(page.getByRole("tab")).toHaveText(WORKSPACE_SECTIONS.map((section) => titleOf(section)))
    await expectSection({ page, section: SETTINGS_TAB.PROFILE })
  })

  test("the console lists Business before Account for an admin", async ({ appPage, authPage, page }) => {
    await signInAs({ authPage, page, email: admin.email })
    await openSection({ appPage, page, address: ROUTES.ADMIN.SETTINGS })

    await expect(page.getByRole("tab")).toHaveText(SETTINGS_TABS.map((section) => titleOf(section)))
    await expectSection({ page, section: SETTINGS_TAB.PROFILE })
  })

  test("each section opens at its own address, and Back and Forward move between them", async ({ appPage, authPage, page }) => {
    await signInAs({ authPage, page, email: customer.email })
    for (const section of WORKSPACE_SECTIONS) {
      await openSection({ appPage, page, address: addressOf({ page: ROUTES.APP.SETTINGS.INDEX, section }) })
      await expectSection({ page, section })
    }

    for (const section of WORKSPACE_SECTIONS.toReversed().slice(1)) {
      await page.goBack({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      await expect(page).toHaveURL(addressOf({ page: ROUTES.APP.SETTINGS.INDEX, section }))
      await expectSection({ page, section })
    }
    await page.goForward({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(page).toHaveURL(addressOf({ page: ROUTES.APP.SETTINGS.INDEX, section: SETTINGS_TAB.PREFERENCES }))
    await expectSection({ page, section: SETTINGS_TAB.PREFERENCES })

    await appPage.waitForHydration(page.getByRole("tablist"))
    await page.getByRole("tab", { exact: true, name: titleOf(SETTINGS_TAB.SESSIONS) }).click()
    await expect(page).toHaveURL(addressOf({ page: ROUTES.APP.SETTINGS.INDEX, section: SETTINGS_TAB.SESSIONS }))
    await expectSection({ page, section: SETTINGS_TAB.SESSIONS })
    await page.goBack()
    await expect(page).toHaveURL(addressOf({ page: ROUTES.APP.SETTINGS.INDEX, section: SETTINGS_TAB.PREFERENCES }))
    await expectSection({ page, section: SETTINGS_TAB.PREFERENCES })
  })

  test("a customer's Account section says the role opens no console permissions and leads to Connected accounts", async ({
    appPage,
    authPage,
    page,
  }) => {
    await signInAs({ authPage, page, email: customer.email })
    await openSection({ appPage, page, address: addressOf({ page: ROUTES.APP.SETTINGS.INDEX, section: SETTINGS_TAB.ACCOUNT }) })
    const account = sectionCard({ page, section: SETTINGS_TAB.ACCOUNT })

    await expect(account.getByText(customer.email, { exact: true })).toBeVisible()
    await expect(account.getByText(settingsMessages.account.roles.customer, { exact: true })).toBeVisible()
    await expect(account.locator("code").filter({ hasText: ROLE_CODES.CUSTOMER })).toBeVisible()
    await expect(account.getByText(settingsMessages.account.permissions.none, { exact: true })).toBeVisible()
    await expect(account.getByText(settingsMessages.account.methods.credential, { exact: true })).toBeVisible()
    await expect(account.getByRole("button", { exact: true, name: authSecurityMessages.delete.start })).toBeVisible()

    await appPage.waitForHydration(account)
    await account.getByRole("link", { exact: true, name: settingsMessages.account.methods.manage }).click()
    await expect(page).toHaveURL(addressOf({ page: ROUTES.APP.SETTINGS.INDEX, section: SETTINGS_TAB.CONNECTED_ACCOUNTS }))
    await expectSection({ page, section: SETTINGS_TAB.CONNECTED_ACCOUNTS })
  })

  test("an admin's Account section lists every resource the admin role grants, and offers no deletion", async ({ appPage, authPage, page }) => {
    await signInAs({ authPage, page, email: admin.email })
    await openSection({ appPage, page, address: addressOf({ page: ROUTES.ADMIN.SETTINGS, section: SETTINGS_TAB.ACCOUNT }) })
    const account = sectionCard({ page, section: SETTINGS_TAB.ACCOUNT })
    const statements = Object.entries(ROLES[ROLE_CODES.ADMIN].statements)

    await expect(account.getByText(settingsMessages.account.roles.admin, { exact: true })).toBeVisible()
    await expect(account.getByRole("listitem")).toHaveCount(statements.length)
    for (const [resource, actions] of statements) {
      await expect(account.getByRole("listitem").filter({ has: page.locator("code").getByText(resource, { exact: true }) }).locator("code")).toHaveText([
        resource,
        ...actions,
      ])
    }
    await expect(account.getByRole("button", { exact: true, name: authSecurityMessages.delete.start })).toHaveCount(0)
  })

  for (const locale of SMALL_PHONE_LOCALES) {
    for (const { account, address, sections } of SMALL_PHONE_PAGES) {
      test(`every settings section at ${address} and its whole menu fit a ${String(SMALL_PHONE_VIEWPORT.width)} px phone in ${locale}`, async ({
        appPage,
        authPage,
        page,
      }) => {
        await page.setViewportSize(SMALL_PHONE_VIEWPORT)
        await signInAs({ authPage, page, email: account.email })
        for (const section of sections) {
          await openSection({ appPage, page, address: addressOf({ page: localizePathname({ locale, pathname: address }), section }) })
          await expectFitsSmallPhone(page)
        }
      })
    }
  }
})
