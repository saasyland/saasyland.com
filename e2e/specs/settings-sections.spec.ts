import type { Locator, Page } from "@playwright/test"

import { ROLES } from "~/src/integrations/better-auth/auth.access"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { SETTINGS } from "~/src/modules/_core/constants/settings"
import type { Settings } from "~/src/modules/_core/types/settings"
import type { User } from "~/src/modules/user/user.types"

import { readJson } from "~/src/lib/programs/read-json"

import { TEST_ADMIN, TEST_CUSTOMER } from "~/e2e/data/accounts"
import { SMALL_PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { expect, test } from "~/e2e/fixtures/auth"
import { boxOf } from "~/e2e/fixtures/box"
import { cardTitled } from "~/e2e/fixtures/cards"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { sidewaysOverflow } from "~/e2e/fixtures/sideways-overflow"
import type { AuthPage } from "~/e2e/pages/auth-page"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import authSecurityMessages from "~/messages/en-US/auth.security.json" with { type: "json" }
import settingsMessages from "~/messages/en-US/components.custom.settings.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const SMALL_PHONE_LOCALES = [
  I18N.SUPPORTED_LOCALE.EN_US,
  I18N.SUPPORTED_LOCALE.DE_DE,
  I18N.SUPPORTED_LOCALE.PL_PL,
] as const satisfies readonly I18n["locale"][]

const WORKSPACE_SECTIONS = SETTINGS.TABS.APP.map(({ tab }) => tab)
const CONSOLE_SECTIONS = SETTINGS.TABS.ADMIN.map(({ tab }) => tab)

const SMALL_PHONE_PAGES = [
  { account: TEST_CUSTOMER, address: ROUTES.APP.SETTINGS.INDEX, sections: WORKSPACE_SECTIONS },
  { account: TEST_ADMIN, address: ROUTES.ADMIN.SETTINGS, sections: CONSOLE_SECTIONS },
] as const

const CARD_EDGE_TOLERANCE_PX = 1

const titleOf = (section: Settings["tab"]): string => settingsMessages.sections[section].title

const sectionCard = ({ page, section }: { readonly page: Page; readonly section: Settings["tab"] }) =>
  cardTitled({ page, title: titleOf(section) })

const addressOf = ({ page, section }: { readonly page: string; readonly section: Settings["tab"] }): string =>
  section === SETTINGS.TAB.PROFILE ? page : `${page}?tab=${section}`

const expectSection = async ({ page, section }: { readonly page: Page; readonly section: Settings["tab"] }): Promise<void> => {
  await expect(page.getByRole("heading", { exact: true, level: 2, name: titleOf(section) })).toBeVisible()
  await expect(page.getByRole("tab", { exact: true, name: titleOf(section) })).toHaveAttribute("aria-selected", "true")
}

const signInAs = async ({
  authPage,
  email,
  page,
}: {
  readonly authPage: AuthPage
  readonly email: User["select"]["email"]
  readonly page: Page
}): Promise<void> => {
  await authPage.signIn(email)
  await expect(page).not.toHaveURL(/\/auth\//u)
}

const clippedControls = ({ area, controls }: { readonly area: Locator; readonly controls: string }): Promise<string[]> =>
  area.evaluate(
    (container, { selector, tolerance }) => {
      const edges = container.getBoundingClientRect()

      return [...container.querySelectorAll(selector)]
        .filter((control) => {
          const box = control.getBoundingClientRect()

          return box.left < edges.left - tolerance || box.right > edges.right + tolerance || control.scrollWidth > control.clientWidth
        })
        .map((control) => control.textContent)
    },
    { selector: controls, tolerance: CARD_EDGE_TOLERANCE_PX },
  )

const expectFitsSmallPhone = async (page: Page): Promise<void> => {
  expect(await sidewaysOverflow(page)).toStrictEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  const panel = page.getByRole("tabpanel")
  const card = panel.locator("[data-slot=card]").first()
  const panelBox = await boxOf(panel)
  const cardBox = await boxOf(card)
  expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(panelBox.x + panelBox.width + CARD_EDGE_TOLERANCE_PX)
  expect(await clippedControls({ area: card, controls: "a, button" })).toStrictEqual([])
  const menu = page.getByRole("tablist")
  await expect(menu.getByRole("tab")).not.toHaveCount(0)
  expect(await clippedControls({ area: menu, controls: "[role=tab]" })).toStrictEqual([])
  expect(await menu.evaluate((list) => list.scrollWidth - list.clientWidth)).toBeLessThanOrEqual(0)
}

test.describe("settings sections", () => {
  test("the workspace lists Profile, Preferences, Security, Sessions, Connected accounts and Account", async ({
    appPage,
    authPage,
    page,
  }) => {
    await signInAs({ authPage, email: TEST_CUSTOMER.email, page })
    await appPage.open(ROUTES.APP.SETTINGS.INDEX)

    await expect(page.getByRole("tab")).toHaveText(WORKSPACE_SECTIONS.map((section) => titleOf(section)))
    await expectSection({ page, section: SETTINGS.TAB.PROFILE })
  })

  test("the console lists Business before Account for an admin", async ({ appPage, authPage, page }) => {
    await signInAs({ authPage, email: TEST_ADMIN.email, page })
    await appPage.open(ROUTES.ADMIN.SETTINGS)

    await expect(page.getByRole("tab")).toHaveText(CONSOLE_SECTIONS.map((section) => titleOf(section)))
    await expectSection({ page, section: SETTINGS.TAB.PROFILE })
  })

  test("each section opens at its own address, and Back and Forward move between them", async ({ appPage, authPage, page }) => {
    await signInAs({ authPage, email: TEST_CUSTOMER.email, page })
    for (const section of WORKSPACE_SECTIONS) {
      await appPage.open(addressOf({ page: ROUTES.APP.SETTINGS.INDEX, section }))
      await expectSection({ page, section })
    }

    for (const section of WORKSPACE_SECTIONS.toReversed().slice(1)) {
      await page.goBack({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      await expect(page).toHaveURL(addressOf({ page: ROUTES.APP.SETTINGS.INDEX, section }))
      await expectSection({ page, section })
    }

    await page.goForward({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(page).toHaveURL(addressOf({ page: ROUTES.APP.SETTINGS.INDEX, section: SETTINGS.TAB.PREFERENCES }))
    await expectSection({ page, section: SETTINGS.TAB.PREFERENCES })

    await waitForHydration(page.getByRole("tablist"))
    await page.getByRole("tab", { exact: true, name: titleOf(SETTINGS.TAB.SESSIONS) }).click()
    await expect(page).toHaveURL(addressOf({ page: ROUTES.APP.SETTINGS.INDEX, section: SETTINGS.TAB.SESSIONS }))
    await expectSection({ page, section: SETTINGS.TAB.SESSIONS })
    await page.goBack()
    await expect(page).toHaveURL(addressOf({ page: ROUTES.APP.SETTINGS.INDEX, section: SETTINGS.TAB.PREFERENCES }))
    await expectSection({ page, section: SETTINGS.TAB.PREFERENCES })
  })

  test("a customer's Account section says the role opens no console permissions and leads to Connected accounts", async ({
    appPage,
    authPage,
    page,
  }) => {
    await signInAs({ authPage, email: TEST_CUSTOMER.email, page })
    await appPage.open(addressOf({ page: ROUTES.APP.SETTINGS.INDEX, section: SETTINGS.TAB.ACCOUNT }))
    const account = sectionCard({ page, section: SETTINGS.TAB.ACCOUNT })

    await expect(account.getByText(TEST_CUSTOMER.email, { exact: true })).toBeVisible()
    await expect(account.getByText(settingsMessages.account.roles.customer, { exact: true })).toBeVisible()
    await expect(account.locator("code").filter({ hasText: AUTH.ROLE.CUSTOMER })).toBeVisible()
    await expect(account.getByText(settingsMessages.account.permissions.none, { exact: true })).toBeVisible()
    await expect(account.getByText(settingsMessages.account.methods.credential, { exact: true })).toBeVisible()
    await expect(account.getByRole("button", { exact: true, name: authSecurityMessages.delete.start })).toBeVisible()

    await waitForHydration(account)
    await account.getByRole("link", { exact: true, name: settingsMessages.account.methods.manage }).click()
    await expect(page).toHaveURL(addressOf({ page: ROUTES.APP.SETTINGS.INDEX, section: SETTINGS.TAB.CONNECTED_ACCOUNTS }))
    await expectSection({ page, section: SETTINGS.TAB.CONNECTED_ACCOUNTS })
  })

  test("an admin's Account section lists every resource the admin role grants, and offers no deletion", async ({
    appPage,
    authPage,
    page,
  }) => {
    await signInAs({ authPage, email: TEST_ADMIN.email, page })
    await appPage.open(addressOf({ page: ROUTES.ADMIN.SETTINGS, section: SETTINGS.TAB.ACCOUNT }))
    const account = sectionCard({ page, section: SETTINGS.TAB.ACCOUNT })
    const statements = Object.entries(ROLES[AUTH.ROLE.ADMIN].statements)

    await expect(account.getByText(settingsMessages.account.roles.admin, { exact: true })).toBeVisible()
    await expect(account.getByRole("listitem")).toHaveCount(statements.length)
    for (const [resource, actions] of statements) {
      await expect(
        account
          .getByRole("listitem")
          .filter({ has: page.locator("code").getByText(resource, { exact: true }) })
          .locator("code"),
      ).toHaveText([resource, ...actions])
    }

    await expect(account.getByRole("button", { exact: true, name: authSecurityMessages.delete.start })).toHaveCount(0)
  })

  test("an admin's Account section in the workspace offers no deletion and says who can delete the account, on a 360 px phone in every locale", async ({
    appPage,
    authPage,
    page,
  }) => {
    await page.setViewportSize(SMALL_PHONE_VIEWPORT)
    await signInAs({ authPage, email: TEST_ADMIN.email, page })

    for (const locale of I18N.SUPPORTED_LOCALES) {
      const messages = readJson({ path: `messages/${locale}/auth.security.json`, schema: e2eZodSchemas.deletionMessages })
      const pathname = localizePathname({ locale, pathname: ROUTES.APP.SETTINGS.INDEX })
      await appPage.open(addressOf({ page: pathname, section: SETTINGS.TAB.ACCOUNT }))
      const account = page.getByRole("tabpanel")

      await expect(account.getByRole("heading", { exact: true, name: messages.delete.title })).toBeVisible()
      await expect(account.getByText(messages.delete.admin, { exact: true })).toBeVisible()
      await expect(account.getByRole("button", { exact: true, name: messages.delete.start })).toHaveCount(0)
      await expectFitsSmallPhone(page)
    }
  })

  for (const locale of SMALL_PHONE_LOCALES) {
    for (const { account, address, sections } of SMALL_PHONE_PAGES) {
      test(`every settings section at ${address} and its whole menu fit a ${SMALL_PHONE_VIEWPORT.width} px phone in ${locale}`, async ({
        appPage,
        authPage,
        page,
      }) => {
        await page.setViewportSize(SMALL_PHONE_VIEWPORT)
        await signInAs({ authPage, email: account.email, page })
        for (const section of sections) {
          await appPage.open(addressOf({ page: localizePathname({ locale, pathname: address }), section }))
          await expectFitsSmallPhone(page)
        }
      })
    }
  }
})
