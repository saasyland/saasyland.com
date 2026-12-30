import type { Locator, Page } from "@playwright/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { THEME } from "~/src/modules/_core/constants/theme"
import { getLocaleName } from "~/src/modules/_core/utils/locale"

import { MENU_WINDOW_WIDTH } from "~/e2e/data/viewports"
import { expect, signInAsAdmin, test } from "~/e2e/fixtures/auth"
import type { BasePage } from "~/e2e/pages/base-page"
import localeSwitcherMessages from "~/messages/en-US/components.custom.locale-switcher.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const WINDOW = { height: 720, width: 1280 } as const

const LEAST_SCROLLBAR_WIDTH = { chromium: 1, firefox: 1, webkit: 0 } as const

test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] }, viewport: WINDOW })

interface PageFixtures {
  readonly appPage: BasePage
  readonly page: Page
}

const spanOf = (locator: Locator) =>
  locator.evaluate((element) => {
    const { left, width } = element.getBoundingClientRect()

    return { left, width }
  })

const scrollbarWidth = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const scroller = document.createElement("div")
    scroller.style.overflow = "scroll"
    scroller.style.scrollbarWidth = getComputedStyle(document.documentElement).scrollbarWidth
    document.body.append(scroller)
    const width = scroller.offsetWidth - scroller.clientWidth
    scroller.remove()

    return width
  })

const hiddenHeight = (scroller: Locator): Promise<number> => scroller.evaluate((element) => element.scrollHeight - element.clientHeight)

const isScrollLocked = (page: Page): Promise<boolean> =>
  page.evaluate(() => [document.documentElement, document.body].some((element) => getComputedStyle(element).overflowY === "hidden"))

const heading = (page: Page): Locator => page.locator("h1")

const openScrollingPage = async ({
  pageFixtures: { appPage, page },
  path,
}: {
  readonly pageFixtures: PageFixtures
  readonly path: string
}): Promise<void> => {
  await page.goto(path)
  await appPage.waitForAppReady()
  expect(await hiddenHeight(page.locator("html")), `the page at ${path} scrolls`).toBeGreaterThan(0)
}

const openAdminPage = async ({ appPage, page, path }: PageFixtures & { readonly path: string }): Promise<void> => {
  await signInAsAdmin(page)
  await appPage.open(path)
}

const growPastPage = async ({ page, scroller }: { readonly page: Page; readonly scroller: Locator }): Promise<void> => {
  const hidden = await hiddenHeight(scroller)
  expect(hidden, "the page scrolls in the starting window").toBeGreaterThan(0)
  await page.setViewportSize({ height: WINDOW.height + hidden, width: WINDOW.width })
  await expect.poll(() => hiddenHeight(scroller), { message: "the page fits the taller window" }).toBe(0)
}

const expectPageToStayWhenItFits = async ({ page, scroller }: { readonly page: Page; readonly scroller: Locator }): Promise<void> => {
  const scrolling = await spanOf(heading(page))
  await growPastPage({ page, scroller })
  expect(await spanOf(heading(page))).toStrictEqual(scrolling)
}

const expectPageToStayWhileOpen = async ({
  overlay,
  page,
  trigger,
}: {
  readonly overlay: Locator
  readonly page: Page
  readonly trigger: Locator
}): Promise<void> => {
  const closed = await spanOf(heading(page))
  await trigger.click()
  await expect(overlay).toBeVisible()
  await expect.poll(() => isScrollLocked(page)).toBe(true)
  expect(await spanOf(heading(page))).toStrictEqual(closed)
}

test("a public page keeps its column in place whether or not it scrolls", async ({ appPage, page }) => {
  await openScrollingPage({ pageFixtures: { appPage, page }, path: ROUTES.TERMS })
  await expectPageToStayWhenItFits({ page, scroller: page.locator("html") })
})

test("an auth page keeps its form in place whether or not it scrolls", async ({ appPage, page }) => {
  await page.goto(ROUTES.AUTH.SIGN_UP)
  await appPage.waitForAppReady()
  await expectPageToStayWhenItFits({ page, scroller: page.locator("html") })
})

test("an admin page keeps its content in place whether or not it scrolls, and the workspace fills the window", async ({
  appPage,
  page,
}) => {
  await openAdminPage({ appPage, page, path: ROUTES.ADMIN.INDEX })
  await expectPageToStayWhenItFits({ page, scroller: page.locator("[data-page-scroller]") })
  expect(await spanOf(page.locator("body"))).toStrictEqual({ left: 0, width: WINDOW.width })
})

test("the window keeps the scrollbar's room on a page that fits", async ({ appPage, browserName, page }) => {
  await openScrollingPage({ pageFixtures: { appPage, page }, path: ROUTES.TERMS })
  await growPastPage({ page, scroller: page.locator("html") })
  const scrollbar = await scrollbarWidth(page)
  expect(scrollbar).toBeGreaterThanOrEqual(LEAST_SCROLLBAR_WIDTH[browserName])
  await expect(page.locator("html")).toHaveCSS("scrollbar-gutter", "stable")
  expect(await spanOf(page.locator("body"))).toStrictEqual({ left: 0, width: WINDOW.width - scrollbar })
})

test("opening the docs search leaves the docs page in place", async ({ appPage, page }) => {
  await openScrollingPage({ pageFixtures: { appPage, page }, path: ROUTES.DOCS.INDEX })
  await expectPageToStayWhileOpen({
    overlay: page.getByRole("dialog", { name: "Search" }),
    page,
    trigger: page.getByRole("button", { name: /^Search/u }),
  })
})

test("opening the language select leaves the docs page in place", async ({ appPage, page }) => {
  await openScrollingPage({ pageFixtures: { appPage, page }, path: ROUTES.DOCS.INDEX })
  await expectPageToStayWhileOpen({
    overlay: page.getByRole("listbox"),
    page,
    trigger: page
      .getByRole("complementary")
      .getByRole("button", { exact: true, name: `${getLocaleName(I18N.DEFAULT_LOCALE)} ${localeSwitcherMessages.label}` }),
  })
})

test("opening and closing the site menu leaves the page in place", async ({ appPage, page }) => {
  await page.setViewportSize({ height: WINDOW.height, width: MENU_WINDOW_WIDTH })
  await openScrollingPage({ pageFixtures: { appPage, page }, path: ROUTES.LICENCE })
  const closed = await spanOf(heading(page))
  const menu = page.getByRole("dialog", { exact: true, name: "Menu" })

  await expectPageToStayWhileOpen({ overlay: menu, page, trigger: page.getByRole("button", { exact: true, name: "Open menu" }) })
  await page.keyboard.press("Escape")
  await expect(menu).toBeHidden()

  await expect.poll(() => isScrollLocked(page)).toBe(false)
  expect(await spanOf(heading(page))).toStrictEqual(closed)
})

test("opening a dialog leaves the admin page in place", async ({ appPage, page }) => {
  await openAdminPage({ appPage, page, path: ROUTES.ADMIN.USERS.ALL })
  await expectPageToStayWhileOpen({
    overlay: page.getByRole("dialog", { name: "Add user" }),
    page,
    trigger: page.getByRole("button", { exact: true, name: "Add user" }),
  })
})

test("opening a menu leaves the admin page in place", async ({ appPage, page }) => {
  await openAdminPage({ appPage, page, path: ROUTES.ADMIN.USERS.ALL })
  await expectPageToStayWhileOpen({
    overlay: page.getByRole("menu"),
    page,
    trigger: page.getByRole("button", { name: /^Actions for /u }).first(),
  })
})

for (const path of [ROUTES.HOME, ROUTES.AUTH.SIGN_IN]) {
  test(`the window behind the dark page at ${path} takes its background in the light theme`, async ({ appPage, page }) => {
    await page.emulateMedia({ colorScheme: THEME.NAME.LIGHT })
    await page.goto(path)
    await appPage.waitForAppReady()
    await expect(page.locator("html")).toHaveClass(/\blight\b/u)
    const surface = await page.locator("body > .dark").evaluate((element) => getComputedStyle(element).backgroundColor)
    await expect(page.locator("html")).toHaveCSS("background-color", surface)
  })
}
