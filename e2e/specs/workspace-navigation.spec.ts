import type { Page } from "@playwright/test"

import { SETTINGS_TAB } from "~/src/data/auth"
import { LOCAL_SERVER_ORIGIN } from "~/src/platform/local-server"
import { APP_NAVIGATION } from "~/src/data/navigation"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import { ROUTES } from "~/src/routes"
import { TEST_ACCOUNTS, TEST_PASSWORD } from "~/e2e/data/accounts"
import { TEST_COURSE } from "~/e2e/data/courses"
import { TEST_LICENSE, TEST_LICENSED_ACCOUNT } from "~/e2e/data/licenses"
import { SMALL_PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { expect, test } from "~/e2e/fixtures/auth"
import { sidewaysOverflow } from "~/e2e/fixtures/sideways-overflow"
import { APP_NAVIGATION_WAIT_UNTIL, type BasePage } from "~/e2e/pages/base-page"
import paletteMessages from "~/messages/en-US/components.custom.command-palette.json" with { type: "json" }
import courseCommandsMessages from "~/messages/en-US/components.custom.course-commands.json" with { type: "json" }
import licenseKeyCommandMessages from "~/messages/en-US/components.custom.license-key-command.json" with { type: "json" }
import settingsMessages from "~/messages/en-US/components.custom.settings.json" with { type: "json" }
import shortcutsMessages from "~/messages/en-US/components.custom.keyboard-shortcuts.json" with { type: "json" }
import authNavigationMessages from "~/messages/en-US/navigation.auth.json" with { type: "json" }
import deSidebarMessages from "~/messages/de-DE/pages.app.sidebar.json" with { type: "json" }
import enSidebarMessages from "~/messages/en-US/pages.app.sidebar.json" with { type: "json" }
import plSidebarMessages from "~/messages/pl-PL/pages.app.sidebar.json" with { type: "json" }
import { IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { ownAddress } from "~/e2e/fixtures/address"

const [admin, customer] = TEST_ACCOUNTS

const PHONE_LOCALES = [
  { locale: "en-US", sections: enSidebarMessages.navigation.sections },
  { locale: "de-DE", sections: deSidebarMessages.navigation.sections },
  { locale: "pl-PL", sections: plSidebarMessages.navigation.sections },
] as const satisfies readonly { readonly locale: SupportedLocale; readonly sections: string }[]

const PHONE_ENTRIES = APP_NAVIGATION.filter(({ to }) => to !== ROUTES.APP.SETTINGS.INDEX)

const signInThroughApi = async ({ baseURL, email, page }: { readonly baseURL: string | undefined; readonly email: string; readonly page: Page }): Promise<void> => {
  const response = await page.request.post("/api/auth/sign-in/email", {
    data: { email, password: TEST_PASSWORD },
    headers: { [IP_ADDRESS_HEADER]: ownAddress(), Origin: baseURL ?? LOCAL_SERVER_ORIGIN },
  })
  expect(response.ok()).toBe(true)
}

const openWorkspace = async ({ appPage, page, path = ROUTES.APP.INDEX }: { readonly appPage: BasePage; readonly page: Page; readonly path?: string }): Promise<void> => {
  await page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
}

const openPalette = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }) => {
  const trigger = page.getByRole("button", { exact: true, name: paletteMessages.app.title })
  await appPage.waitForHydration(trigger)
  await page.keyboard.press("ControlOrMeta+k")
  const palette = page.getByRole("dialog", { name: paletteMessages.app.title })
  await expect(palette.getByRole("searchbox", { name: paletteMessages.app.placeholder })).toBeFocused()
  return palette
}

test("⌘K in the workspace finds a page, a course and a settings section, and copies the licence key", async ({
  appPage,
  baseURL,
  page,
  readClipboard,
}) => {
  await signInThroughApi({ page, email: TEST_LICENSED_ACCOUNT.email, baseURL })
  await openWorkspace({ appPage, page })

  const palette = await openPalette({ appPage, page })
  const search = palette.getByRole("searchbox", { name: paletteMessages.app.placeholder })
  await search.fill(authNavigationMessages.app.overview)
  await expect(palette.getByRole("group", { name: paletteMessages.groups.pages }).getByRole("menuitem")).toHaveText([
    authNavigationMessages.app.overview,
  ])
  await search.fill(TEST_COURSE.title["en-US"])
  await expect(palette.getByRole("group", { name: courseCommandsMessages.courses }).getByRole("menuitem").first()).toContainText(
    TEST_COURSE.title["en-US"],
  )
  await search.fill(settingsMessages.sections.security.title)
  const security = palette.getByRole("group", { name: paletteMessages.groups.settings }).getByRole("menuitem", {
    name: new RegExp(`^${settingsMessages.sections.security.title}`, "u"),
  })
  await security.click()
  await expect(page).toHaveURL(`${ROUTES.APP.SETTINGS.INDEX}?tab=${SETTINGS_TAB.SECURITY}`)
  await appPage.waitForAppReady()

  const reopened = await openPalette({ appPage, page })
  await reopened.getByRole("searchbox", { name: paletteMessages.app.placeholder }).fill(licenseKeyCommandMessages.copyKey)
  await reopened.getByRole("menuitem", { name: new RegExp(`^${licenseKeyCommandMessages.copyKey}`, "u") }).click()
  await expect(page.getByText(licenseKeyCommandMessages.keyCopied)).toBeVisible()
  expect(await readClipboard()).toBe(TEST_LICENSE.key)
})

test("? lists the keyboard shortcuts in the workspace and in the console, and the sidebar opens the same list", async ({
  appPage,
  authPage,
  baseURL,
  page,
}) => {
  await signInThroughApi({ page, email: customer.email, baseURL })
  await openWorkspace({ appPage, page })
  await appPage.waitForHydration(page.getByRole("button", { exact: true, name: paletteMessages.app.title }))

  await page.keyboard.press("?")
  const dialog = page.getByRole("dialog", { name: shortcutsMessages.title })
  await expect(dialog.getByRole("region", { name: shortcutsMessages.scopes.workspace })).toContainText(authNavigationMessages.shortcuts.palette)
  await expect(dialog.getByRole("region", { name: shortcutsMessages.scopes.palette })).toContainText(authNavigationMessages.shortcuts.move)
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
  await page.getByRole("button", { exact: true, name: shortcutsMessages.title }).click()
  await expect(dialog).toBeVisible()
  await page.keyboard.press("Escape")

  await page.context().clearCookies()
  await authPage.signIn(admin.email)
  await expect(page).toHaveURL(/\/admin\/?$/u)
  await appPage.waitForAppReady()
  await appPage.waitForHydration(page.getByRole("button", { exact: true, name: paletteMessages.admin.title }))
  await page.keyboard.press("?")
  await expect(dialog.getByRole("region", { name: shortcutsMessages.scopes.workspace })).toContainText(authNavigationMessages.shortcuts.sidebar)
})

test.describe("on a 360 px phone", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: SMALL_PHONE_VIEWPORT })

  for (const { locale, sections } of PHONE_LOCALES) {
    test(`the workspace keeps its four main pages in a bar under the page, inside the window, in ${locale}`, async ({
      appPage,
      baseURL,
      page,
    }) => {
      await signInThroughApi({ page, email: customer.email, baseURL })
      await openWorkspace({ appPage, page, path: localizePathname({ locale, pathname: ROUTES.APP.INDEX }) })

      const bar = page.getByRole("navigation", { exact: true, name: sections })
      const links = bar.getByRole("link")
      await expect(links).toHaveCount(PHONE_ENTRIES.length)
      expect(await sidewaysOverflow(page)).toStrictEqual([])
      const barBox = await bar.boundingBox()
      const scrollerBox = await page.locator("[data-page-scroller]").boundingBox()
      if (!barBox || !scrollerBox) {
        throw new Error("The bar or the page is not on screen")
      }
      expect(Math.round(barBox.y + barBox.height)).toBe(SMALL_PHONE_VIEWPORT.height)
      expect(scrollerBox.y + scrollerBox.height).toBeLessThanOrEqual(barBox.y + 1)
      for (const label of await links.locator("span").all()) {
        expect(await label.evaluate((element) => element.scrollWidth <= element.clientWidth), await label.innerText()).toBe(true)
      }

      await links.last().click()
      await expect(page).toHaveURL(localizePathname({ locale, pathname: PHONE_ENTRIES.at(-1)?.to ?? ROUTES.APP.INDEX }))
      await expect(links.last()).toHaveAttribute("aria-current", "page")
    })
  }

  test("the palette fits the window and cuts a long course summary short", async ({ appPage, baseURL, page }) => {
    await signInThroughApi({ page, email: TEST_LICENSED_ACCOUNT.email, baseURL })
    await openWorkspace({ appPage, page })

    const palette = await openPalette({ appPage, page })
    await expect(palette.getByRole("group", { name: courseCommandsMessages.courses })).toBeVisible()
    expect(await sidewaysOverflow(page)).toStrictEqual([])
  })

  test("the bar works before the workspace's scripts run", async ({ baseURL, pageWithoutJavaScript }) => {
    await pageWithoutJavaScript.setViewportSize(SMALL_PHONE_VIEWPORT)
    await signInThroughApi({ page: pageWithoutJavaScript, email: customer.email, baseURL })
    await pageWithoutJavaScript.goto(ROUTES.APP.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

    const bar = pageWithoutJavaScript.getByRole("navigation", { exact: true, name: enSidebarMessages.navigation.sections })
    await bar.getByRole("link").nth(2).click()
    await expect(pageWithoutJavaScript).toHaveURL(PHONE_ENTRIES[2]?.to ?? ROUTES.APP.INDEX)
  })
})
