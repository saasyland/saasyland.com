import type { Locator, Page } from "@playwright/test"

import localeSwitcherMessages from "~/messages/en-US/components.custom.locale-switcher.json" with { type: "json" }
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { getLocaleName } from "~/src/modules/_core/utils/locale"
import { ROUTES } from "~/src/routes"
import { TEST_ACCOUNTS } from "~/e2e/data/accounts"
import { MENU_WINDOW_WIDTH } from "~/e2e/data/viewports"
import { expect, test } from "~/e2e/fixtures/auth"
import type { AuthPage } from "~/e2e/pages/auth-page"
import { APP_NAVIGATION_WAIT_UNTIL, type BasePage } from "~/e2e/pages/base-page"

const [admin] = TEST_ACCOUNTS

const WINDOW = { height: 720, width: 1280 } as const

test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] }, viewport: WINDOW })

interface Box {
  left: number
  width: number
}

interface PageFixtures {
  appPage: BasePage
  page: Page
}

const boxOf = async (locator: Locator): Promise<Box> =>
  locator.evaluate((element) => {
    const { left, width } = element.getBoundingClientRect()
    return { left, width }
  })

const hiddenHeight = async (scroller: Locator): Promise<number> =>
  scroller.evaluate((element) => element.scrollHeight - element.clientHeight)

const isScrollLocked = async (page: Page): Promise<boolean> =>
  page.evaluate(() => [document.documentElement, document.body].some((element) => getComputedStyle(element).overflowY === "hidden"))

const heading = (page: Page): Locator => page.locator("h1")

const openScrollingPage = async ({ pageFixtures: { appPage, page }, path }: { readonly pageFixtures: PageFixtures; readonly path: string }): Promise<void> => {
  await page.goto(path)
  await appPage.waitForAppReady()
  expect(await hiddenHeight(page.locator("html")), `the page at ${path} scrolls`).toBeGreaterThan(0)
}

const openAdminPage = async ({
  appPage,
  authPage,
  page,
  path,
}: PageFixtures & {
  readonly authPage: AuthPage
  readonly path: string
}): Promise<void> => {
  await authPage.signIn(admin.email)
  await expect(page).toHaveURL(/\/admin\/?$/u)
  await appPage.waitForAppReady()
  await page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
}

const growPastPage = async ({ page, scroller }: { readonly page: Page; readonly scroller: Locator }): Promise<void> => {
  const hidden = await hiddenHeight(scroller)
  expect(hidden, "the page scrolls in the starting window").toBeGreaterThan(0)
  await page.setViewportSize({ height: WINDOW.height + hidden, width: WINDOW.width })
  await expect.poll(async () => hiddenHeight(scroller), { message: "the page fits the taller window" }).toBe(0)
}

const expectPageToStayWhenItFits = async ({ page, scroller }: { readonly page: Page; readonly scroller: Locator }): Promise<void> => {
  const scrolling = await boxOf(heading(page))
  await growPastPage({ page, scroller })
  expect(await boxOf(heading(page))).toEqual(scrolling)
}

const expectPageToStayWhileOpen = async ({ overlay, page, trigger }: { readonly overlay: Locator; readonly page: Page; readonly trigger: Locator }): Promise<void> => {
  const closed = await boxOf(heading(page))
  await trigger.click()
  await expect(overlay).toBeVisible()
  await expect.poll(async () => isScrollLocked(page)).toBe(true)
  expect(await boxOf(heading(page))).toEqual(closed)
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
  authPage,
  page,
}) => {
  await openAdminPage({ appPage, authPage, page, path: ROUTES.ADMIN.INDEX })
  await expectPageToStayWhenItFits({ page, scroller: page.locator("[data-page-scroller]") })
  expect(await boxOf(page.locator("body"))).toEqual({ left: 0, width: WINDOW.width })
})

test("the window keeps the scrollbar's room on a page that fits", async ({ appPage, browserName, page }) => {
  test.skip(browserName !== "chromium", "WebKit on macOS draws overlay scrollbars, which take no room")
  await openScrollingPage({ pageFixtures: { appPage, page }, path: ROUTES.TERMS })
  await growPastPage({ page, scroller: page.locator("html") })
  expect((await boxOf(page.locator("body"))).width).toBeLessThan(WINDOW.width)
})

test("opening the docs search leaves the docs page in place", async ({ appPage, page }) => {
  await openScrollingPage({ pageFixtures: { appPage, page }, path: ROUTES.DOCS.INDEX })
  await expectPageToStayWhileOpen({ page, trigger: page.getByRole("button", { name: /^Search/u }), overlay: page.getByRole("dialog", { name: "Search" }) })
})

test("opening the language select leaves the docs page in place", async ({ appPage, page }) => {
  await openScrollingPage({ pageFixtures: { appPage, page }, path: ROUTES.DOCS.INDEX })
  await expectPageToStayWhileOpen({
    page,
    trigger: page
      .getByRole("complementary")
      .getByRole("button", { exact: true, name: `${getLocaleName(I18N.DEFAULT_LOCALE)} ${localeSwitcherMessages.label}` }),
    overlay: page.getByRole("listbox"),
  })
})

test("opening and closing the site menu leaves the page in place", async ({ appPage, page }) => {
  await page.setViewportSize({ height: WINDOW.height, width: MENU_WINDOW_WIDTH })
  await openScrollingPage({ pageFixtures: { appPage, page }, path: ROUTES.LICENCE })
  const closed = await boxOf(heading(page))
  const menu = page.getByRole("dialog", { exact: true, name: "Menu" })

  await expectPageToStayWhileOpen({ page, trigger: page.getByRole("button", { exact: true, name: "Open menu" }), overlay: menu })
  await page.keyboard.press("Escape")
  await expect(menu).toBeHidden()

  await expect.poll(async () => isScrollLocked(page)).toBe(false)
  expect(await boxOf(heading(page))).toEqual(closed)
})

test("opening a dialog leaves the admin page in place", async ({ appPage, authPage, page }) => {
  await openAdminPage({ appPage, authPage, page, path: ROUTES.ADMIN.USERS.ALL })
  await expectPageToStayWhileOpen({
    page,
    trigger: page.getByRole("button", { name: "Add user", exact: true }),
    overlay: page.getByRole("dialog", { name: "Add user" }),
  })
})

test("opening a menu leaves the admin page in place", async ({ appPage, authPage, page }) => {
  await openAdminPage({ appPage, authPage, page, path: ROUTES.ADMIN.USERS.ALL })
  await expectPageToStayWhileOpen({ page, trigger: page.getByRole("button", { name: /^Actions for /u }).first(), overlay: page.getByRole("menu") })
})

for (const path of [ROUTES.HOME, ROUTES.AUTH.SIGN_IN]) {
  test(`the window behind the dark page at ${path} takes its background in the light theme`, async ({ appPage, page }) => {
    await page.emulateMedia({ colorScheme: "light" })
    await page.goto(path)
    await appPage.waitForAppReady()
    await expect(page.locator("html")).toHaveClass(/\blight\b/u)
    const surface = await page.locator("body > .dark").evaluate((element) => getComputedStyle(element).backgroundColor)
    await expect(page.locator("html")).toHaveCSS("background-color", surface)
  })
}
