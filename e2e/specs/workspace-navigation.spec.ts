import type { Page } from "@playwright/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { APP_NAVIGATION } from "~/src/modules/_core/constants/app-navigation"
import { PAGE_TRANSITIONS } from "~/src/modules/_core/constants/page-transitions"
import { SETTINGS } from "~/src/modules/_core/constants/settings"

import { TEST_CUSTOMER } from "~/e2e/data/accounts"
import { TEST_COURSE } from "~/e2e/data/courses"
import { TEST_LICENSE, TEST_LICENSED_ACCOUNT } from "~/e2e/data/licenses"
import { SMALL_PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { expect, signInAsAdmin, signInThroughTheApi, test } from "~/e2e/fixtures/auth"
import { boxOf } from "~/e2e/fixtures/box"
import { holdClientScripts } from "~/e2e/fixtures/client-scripts"
import { pressShortcut } from "~/e2e/fixtures/shortcuts"
import { sidewaysOverflow } from "~/e2e/fixtures/sideways-overflow"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import deSidebarMessages from "~/messages/de-DE/pages.app.sidebar.json" with { type: "json" }
import paletteMessages from "~/messages/en-US/components.custom.command-palette.json" with { type: "json" }
import courseCommandsMessages from "~/messages/en-US/components.custom.course-commands.json" with { type: "json" }
import shortcutsMessages from "~/messages/en-US/components.custom.keyboard-shortcuts.json" with { type: "json" }
import licenseKeyCommandMessages from "~/messages/en-US/components.custom.license-key-command.json" with { type: "json" }
import settingsMessages from "~/messages/en-US/components.custom.settings.json" with { type: "json" }
import authNavigationMessages from "~/messages/en-US/navigation.auth.json" with { type: "json" }
import enLicenseNavigation from "~/messages/en-US/navigation.license.json" with { type: "json" }
import appMessages from "~/messages/en-US/pages.app.json" with { type: "json" }
import enSidebarMessages from "~/messages/en-US/pages.app.sidebar.json" with { type: "json" }
import licenseMessages from "~/messages/en-US/pages.license.json" with { type: "json" }
import plSidebarMessages from "~/messages/pl-PL/pages.app.sidebar.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const PHONE_LOCALES = [
  { locale: I18N.SUPPORTED_LOCALE.EN_US, sections: enSidebarMessages.navigation.sections },
  { locale: I18N.SUPPORTED_LOCALE.DE_DE, sections: deSidebarMessages.navigation.sections },
  { locale: I18N.SUPPORTED_LOCALE.PL_PL, sections: plSidebarMessages.navigation.sections },
]

const PHONE_ENTRIES = APP_NAVIGATION.PAGES.filter(({ to }) => to !== ROUTES.APP.SETTINGS.INDEX)

const openPalette = async (page: Page) => {
  await pressShortcut({ keys: "ControlOrMeta+k", page })
  const palette = page.getByRole("dialog", { name: paletteMessages.app.title })
  await expect(palette.getByRole("searchbox", { name: paletteMessages.app.placeholder })).toBeFocused()

  return palette
}

test("⌘K in the workspace finds a page, a course and a settings section, and copies the licence key", async ({
  appPage,
  origin,
  page,
  readClipboard,
}) => {
  await signInThroughTheApi({ email: TEST_LICENSED_ACCOUNT.email, origin, request: page.request })
  await appPage.open(ROUTES.APP.INDEX)

  const palette = await openPalette(page)
  const search = palette.getByRole("searchbox", { name: paletteMessages.app.placeholder })
  await search.fill(authNavigationMessages.app.overview)
  await expect(palette.getByRole("group", { name: paletteMessages.groups.pages }).getByRole("menuitem")).toHaveText([
    authNavigationMessages.app.overview,
  ])
  await search.fill(TEST_COURSE.title[I18N.SUPPORTED_LOCALE.EN_US])
  await expect(palette.getByRole("group", { name: courseCommandsMessages.courses }).getByRole("menuitem").first()).toContainText(
    TEST_COURSE.title[I18N.SUPPORTED_LOCALE.EN_US],
  )
  await search.fill(settingsMessages.sections.security.title)
  const security = palette.getByRole("group", { name: paletteMessages.groups.settings }).getByRole("menuitem", {
    name: new RegExp(`^${settingsMessages.sections.security.title}`, "u"),
  })
  await security.click()
  await expect(page).toHaveURL(`${ROUTES.APP.SETTINGS.INDEX}?tab=${SETTINGS.TAB.SECURITY}`)
  await appPage.waitForAppReady()

  const reopened = await openPalette(page)
  await reopened.getByRole("searchbox", { name: paletteMessages.app.placeholder }).fill(licenseKeyCommandMessages.copyKey)
  await reopened.getByRole("menuitem", { name: new RegExp(`^${licenseKeyCommandMessages.copyKey}`, "u") }).click()
  await expect(page.getByText(licenseKeyCommandMessages.keyCopied)).toBeVisible()
  expect(await readClipboard()).toBe(TEST_LICENSE.key)
})

test("? lists the keyboard shortcuts in the workspace and in the console, and the sidebar opens the same list", async ({
  appPage,
  origin,
  page,
}) => {
  await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: page.request })
  await appPage.open(ROUTES.APP.INDEX)

  await pressShortcut({ keys: "?", page })
  const dialog = page.getByRole("dialog", { name: shortcutsMessages.title })
  await expect(dialog.getByRole("region", { name: shortcutsMessages.scopes.workspace })).toContainText(
    authNavigationMessages.shortcuts.palette,
  )
  await expect(dialog.getByRole("region", { name: shortcutsMessages.scopes.palette })).toContainText(authNavigationMessages.shortcuts.move)
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
  await page.getByRole("button", { exact: true, name: shortcutsMessages.title }).click()
  await expect(dialog).toBeVisible()
  await page.keyboard.press("Escape")

  await page.context().clearCookies()
  await signInAsAdmin(page)
  await pressShortcut({ keys: "?", page })
  await expect(dialog.getByRole("region", { name: shortcutsMessages.scopes.workspace })).toContainText(
    authNavigationMessages.shortcuts.sidebar,
  )
})

test("a workspace page whose code has not loaded yet keeps the current page, the header, the sidebar and an open palette on screen until it arrives", async ({
  appPage,
  origin,
  page,
}) => {
  await page.clock.install()
  await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: page.request })
  await appPage.open(ROUTES.APP.INDEX)
  const sidebar = page.getByRole("navigation", { exact: true, name: enSidebarMessages.navigation.label })
  const release = await holdClientScripts(page)

  await sidebar.getByRole("link", { name: enLicenseNavigation.app.license }).click()
  await pressShortcut({ keys: "ControlOrMeta+k", page })
  const palette = page.getByRole("dialog", { name: paletteMessages.app.title })
  await expect(palette).toBeVisible()
  await page.clock.fastForward(PAGE_TRANSITIONS.PENDING_MS)

  await expect(palette).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("heading", { level: 1, name: appMessages.metadata.title })).toBeVisible()
  await expect(page.getByRole("button", { name: paletteMessages.app.title })).toBeVisible()
  await expect(sidebar.getByRole("link", { name: enLicenseNavigation.app.license })).toBeVisible()
  release()
  await expect(page.getByRole("heading", { exact: true, level: 1, name: licenseMessages.metadata.title })).toBeVisible()
})

test.describe("on a 360 px phone", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: SMALL_PHONE_VIEWPORT })

  for (const { locale, sections } of PHONE_LOCALES) {
    test(`the workspace keeps its four main pages in a bar under the page, inside the window, in ${locale}`, async ({
      appPage,
      origin,
      page,
    }) => {
      await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: page.request })
      await appPage.open(localizePathname({ locale, pathname: ROUTES.APP.INDEX }))

      const bar = page.getByRole("navigation", { exact: true, name: sections })
      const links = bar.getByRole("link")
      const labels = links.locator("span")
      await expect(links).toHaveCount(PHONE_ENTRIES.length)
      await expect(labels).toHaveCount(PHONE_ENTRIES.length)
      expect(await sidewaysOverflow(page)).toStrictEqual([])
      const barBox = await boxOf(bar)
      const scrollerBox = await boxOf(page.locator("[data-page-scroller]"))

      expect(Math.round(barBox.y + barBox.height)).toBe(SMALL_PHONE_VIEWPORT.height)
      expect(scrollerBox.y + scrollerBox.height).toBeLessThanOrEqual(barBox.y + 1)
      for (const label of await labels.all()) {
        expect(await label.evaluate((element) => element.scrollWidth <= element.clientWidth), await label.innerText()).toBe(true)
      }

      await links.last().click()
      await expect(page).toHaveURL(localizePathname({ locale, pathname: PHONE_ENTRIES.at(-1)?.to ?? ROUTES.APP.INDEX }))
      await expect(links.last()).toHaveAttribute("aria-current", "page")
    })
  }

  test("the palette fits the window and cuts a long course summary short", async ({ appPage, origin, page }) => {
    await signInThroughTheApi({ email: TEST_LICENSED_ACCOUNT.email, origin, request: page.request })
    await appPage.open(ROUTES.APP.INDEX)

    const palette = await openPalette(page)
    await expect(palette.getByRole("group", { name: courseCommandsMessages.courses })).toBeVisible()
    expect(await sidewaysOverflow(page)).toStrictEqual([])
  })

  test("the bar works before the workspace's scripts run", async ({ origin, pageWithoutJavaScript }) => {
    await pageWithoutJavaScript.setViewportSize(SMALL_PHONE_VIEWPORT)
    await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: pageWithoutJavaScript.request })
    await pageWithoutJavaScript.goto(ROUTES.APP.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

    const bar = pageWithoutJavaScript.getByRole("navigation", { exact: true, name: enSidebarMessages.navigation.sections })
    await bar.getByRole("link", { name: enLicenseNavigation.app.license }).click()
    await expect(pageWithoutJavaScript).toHaveURL(ROUTES.APP.LICENSE)
  })
})
