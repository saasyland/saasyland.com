import type { Page } from "@playwright/test"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { DATA_GRID_MIN_SCROLL_WIDTH } from "~/src/modules/_core/constants/data-grid"

import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { TEST_COURSE, TEST_LESSON_WITHOUT_VIDEO, TEST_PREVIEW_LESSON } from "~/e2e/data/courses"
import { TEST_MACHINES_LICENSE } from "~/e2e/data/licenses"
import { DESKTOP_VIEWPORT, PHONE_VIEWPORT, SMALL_PHONE_VIEWPORT, TABLET_VIEWPORT, TEXT_LAYOUT_VIEWPORTS } from "~/e2e/data/viewports"
import { expect, signInAsAdmin, test } from "~/e2e/fixtures/auth"
import { CLIENT_SCRIPT } from "~/e2e/fixtures/client-scripts"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { textLayoutProblems } from "~/e2e/fixtures/text-layout"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import gridLabels from "~/messages/en-US/components.custom.data-grid.json" with { type: "json" }
import labels from "~/messages/en-US/pages.admin.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const [WIDE_VIEWPORT] = TEXT_LAYOUT_VIEWPORTS

const TRANSPARENT = "rgba(0, 0, 0, 0)"

const PINNING_SIDES = [
  { endInset: "0px", seeThrough: false, viewport: WIDE_VIEWPORT, where: "stay in view over the scrolling ones" },
  { endInset: "auto", seeThrough: true, viewport: SMALL_PHONE_VIEWPORT, where: "scroll with the others and let the scroll shade show" },
] as const

const ADMIN_PAGES = [
  `${ROUTES.ADMIN.COURSES.INDEX}/${TEST_COURSE.id}`,
  `${ROUTES.ADMIN.COURSES.INDEX}/${TEST_COURSE.id}/lessons/${TEST_PREVIEW_LESSON.id}`,
  `${ROUTES.ADMIN.COURSES.INDEX}/${TEST_COURSE.id}/lessons/${TEST_LESSON_WITHOUT_VIDEO.id}`,
  ROUTES.ADMIN.COURSES.INDEX,
  ROUTES.ADMIN.USERS.ALL,
  ROUTES.ADMIN.USERS.CUSTOMERS,
  ROUTES.ADMIN.USERS.INVITATIONS,
  `${ROUTES.ADMIN.USERS.INDEX}/${TEST_MACHINES_LICENSE.user.id}`,
  ROUTES.ADMIN.ORDERS,
  ROUTES.ADMIN.PRODUCTS,
] as const

const PAGE_LAYOUT_TIMEOUT_MS = 5000

const GRID_PAGES = [
  ROUTES.ADMIN.COURSES.INDEX,
  ROUTES.ADMIN.USERS.ALL,
  ROUTES.ADMIN.USERS.CUSTOMERS,
  ROUTES.ADMIN.USERS.INVITATIONS,
  ROUTES.ADMIN.USERS.AUDIT_LOG,
  ROUTES.ADMIN.ORDERS,
  ROUTES.ADMIN.PRODUCTS,
  `${ROUTES.ADMIN.PRODUCTS}?tab=categories`,
  `${ROUTES.ADMIN.PRODUCTS}?tab=collections`,
  ROUTES.ADMIN.DISCOUNTS,
  ROUTES.ADMIN.NEWSLETTER.INDEX,
  ROUTES.ADMIN.NEWSLETTER.ISSUES,
  ROUTES.ADMIN.BLOG,
] as const

const NARROW_PAGES = [
  { path: ROUTES.ADMIN.INDEX, viewport: TABLET_VIEWPORT },
  { path: ROUTES.ADMIN.USERS.ALL, viewport: SMALL_PHONE_VIEWPORT },
  { path: ROUTES.ADMIN.COURSES.CREATE, viewport: SMALL_PHONE_VIEWPORT },
] as const

const CLEAR = { clipped: [], overflow: [], overlaps: [], truncated: [] }

const fontsLoaded = async (page: Page): Promise<void> => {
  await page.evaluate(async () => {
    await document.fonts.ready
  })
}

test("the admin course form and tables keep every line of text whole, clear of the others and inside the window", async ({
  appPage,
  page,
}) => {
  test.setTimeout(Math.max(test.info().timeout, ADMIN_PAGES.length * TEXT_LAYOUT_VIEWPORTS.length * PAGE_LAYOUT_TIMEOUT_MS))
  await signInAsAdmin(page)

  for (const viewport of TEXT_LAYOUT_VIEWPORTS) {
    await page.setViewportSize(viewport)
    for (const path of ADMIN_PAGES) {
      await appPage.open(path)
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
      await fontsLoaded(page)

      expect(await textLayoutProblems(page.locator("body")), `${path} at ${String(viewport.width)}px`).toStrictEqual(CLEAR)
    }
  }
})

test("the page header, its tabs and the language picker of a form keep their text whole on a narrow window, in every locale", async ({
  appPage,
  page,
}) => {
  test.setTimeout(Math.max(test.info().timeout, NARROW_PAGES.length * I18N.SUPPORTED_LOCALES.length * PAGE_LAYOUT_TIMEOUT_MS))
  await signInAsAdmin(page)

  for (const { path, viewport } of NARROW_PAGES) {
    await page.setViewportSize(viewport)
    for (const locale of I18N.SUPPORTED_LOCALES) {
      const prefix = locale === I18N.DEFAULT_LOCALE ? "" : `/${locale}`
      await appPage.open(`${prefix}${path}`)
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
      await fontsLoaded(page)

      expect.soft(await textLayoutProblems(page.locator("body")), `${path} in ${locale}`).toStrictEqual(CLEAR)
    }
  }
})

test("a grid's search field ends a placeholder that does not fit with an ellipsis", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await page.setViewportSize(SMALL_PHONE_VIEWPORT)
  await appPage.open(`/de-DE${ROUTES.ADMIN.USERS.CUSTOMERS}`)

  await expect(page.getByRole("searchbox")).toHaveCSS("text-overflow", "ellipsis")
})

const cutInCells = (page: Page): Promise<string[]> =>
  page.locator("[data-slot=table-container] td").evaluateAll((cells) => {
    const SCREEN_READER_PX = 1
    const ROUNDING_PX = 1

    const shortenedBy = ({ cell, element }: { readonly cell: Element; readonly element: Element }): Element | null => {
      for (let node: Element | null = element; node && node !== cell; node = node.parentElement) {
        if (getComputedStyle(node).textOverflow === "ellipsis") {
          return node
        }
      }

      return null
    }

    const textBox = (element: Element): DOMRect => {
      const text = document.createRange()
      text.selectNodeContents(element)

      return text.getBoundingClientRect()
    }

    return cells.flatMap((cell) => {
      const { left, right } = cell.getBoundingClientRect()
      const { paddingLeft, paddingRight } = getComputedStyle(cell)
      const start = left + Number.parseFloat(paddingLeft) - ROUNDING_PX
      const end = right - Number.parseFloat(paddingRight) + ROUNDING_PX

      return [...cell.querySelectorAll("*")]
        .filter((element) => element.children.length === 0 && element.textContent !== "" && element.checkVisibility())
        .filter((element) => {
          const shortened = shortenedBy({ cell, element })
          const box = element.getBoundingClientRect()
          const shown = shortened ? [shortened.getBoundingClientRect()] : [box, textBox(element)]

          return box.width > SCREEN_READER_PX && shown.some((rect) => rect.left < start || rect.right > end)
        })
        .map((element) => element.textContent)
    })
  })

const overflowingHeaders = (page: Page): Promise<string[]> =>
  page
    .locator("[data-slot=data-grid-header-label]")
    .evaluateAll((headers) =>
      headers
        .filter((label) => label.scrollWidth > label.clientWidth || label.scrollHeight > label.clientHeight)
        .map((label) => label.textContent),
    )

const scrollingRoom = (page: Page): Promise<number[]> =>
  page.locator("[data-slot=table-container]").evaluateAll((scrollers) =>
    scrollers
      .filter((scroller) => scroller.scrollWidth > scroller.clientWidth)
      .map((scroller) => {
        const pinned = [...scroller.querySelectorAll("thead th")].filter((cell) => {
          const { left, right } = getComputedStyle(cell)

          return left !== "auto" || right !== "auto"
        })

        return scroller.clientWidth - pinned.reduce((width, cell) => width + cell.getBoundingClientRect().width, 0)
      }),
  )

test("every admin grid fits each header label in its column on at most two lines and shows the text of each cell whole or with an ellipsis, in every locale, on a phone, where no column takes the room left over", async ({
  appPage,
  page,
}) => {
  test.setTimeout(Math.max(test.info().timeout, GRID_PAGES.length * I18N.SUPPORTED_LOCALES.length * PAGE_LAYOUT_TIMEOUT_MS))
  await signInAsAdmin(page)
  await page.setViewportSize(PHONE_VIEWPORT)

  for (const locale of I18N.SUPPORTED_LOCALES) {
    const prefix = locale === I18N.DEFAULT_LOCALE ? "" : `/${locale}`
    for (const path of GRID_PAGES) {
      await appPage.open(`${prefix}${path}`)
      await expect(page.locator("[data-slot=data-grid-header-label]").first()).toBeVisible()
      await fontsLoaded(page)

      expect.soft(await overflowingHeaders(page), `${path} in ${locale}`).toStrictEqual([])
      expect.soft(await cutInCells(page), `${path} in ${locale}`).toStrictEqual([])
    }
  }
})

test("the users grid fits the header of every column it hides by default in its column on at most two lines, in every locale, on a phone", async ({
  appPage,
  page,
}) => {
  test.setTimeout(Math.max(test.info().timeout, I18N.SUPPORTED_LOCALES.length * PAGE_LAYOUT_TIMEOUT_MS))
  await signInAsAdmin(page)
  await page.setViewportSize(PHONE_VIEWPORT)
  await appPage.open(ROUTES.ADMIN.USERS.ALL)

  const hidden = page.getByRole("menuitemcheckbox", { checked: false })
  await page.getByRole("button", { name: gridLabels.toolbar.columns }).click()
  await expect(hidden.first()).toBeVisible()
  while ((await hidden.count()) > 0) {
    await hidden.first().click()
  }

  await page.keyboard.press("Escape")

  for (const locale of I18N.SUPPORTED_LOCALES) {
    const prefix = locale === I18N.DEFAULT_LOCALE ? "" : `/${locale}`
    await appPage.open(`${prefix}${ROUTES.ADMIN.USERS.ALL}`)
    await expect(page.locator("[data-slot=data-grid-header-label]").first()).toBeVisible()
    await fontsLoaded(page)

    expect(await overflowingHeaders(page), locale).toStrictEqual([])
  }
})

test("every admin grid on a phone keeps its columns pinned only while they leave the others room to scroll into view", async ({
  appPage,
  page,
}) => {
  test.setTimeout(Math.max(test.info().timeout, GRID_PAGES.length * PAGE_LAYOUT_TIMEOUT_MS))
  await signInAsAdmin(page)
  await page.setViewportSize(PHONE_VIEWPORT)

  for (const path of GRID_PAGES) {
    await appPage.open(path)
    await expect(page.locator("[data-slot=data-grid-header-label]").first()).toBeVisible()

    await expect
      .poll(async () => {
        const room = await scrollingRoom(page)

        return room.filter((width) => width < DATA_GRID_MIN_SCROLL_WIDTH)
      }, path)
      .toStrictEqual([])
  }
})

for (const { endInset, seeThrough, viewport, where } of PINNING_SIDES) {
  test(`the users grid's pinned columns at ${String(viewport.width)} px ${where} in the server's HTML, before the page hydrates and after`, async ({
    appPage,
    page,
  }) => {
    await signInAsAdmin(page)
    await page.setViewportSize(viewport)
    const actions = page.getByRole("columnheader", { exact: true, name: gridLabels.actions.header })
    const pinnedCells = page.locator("tbody td[data-pinned]")
    const pinning = async (): Promise<{ inset: string; seeThrough: boolean[] }> => ({
      inset: await actions.evaluate((cell) => getComputedStyle(cell).insetInlineEnd),
      seeThrough: await pinnedCells.evaluateAll(
        (cells, transparent) => [...new Set(cells.map((cell) => getComputedStyle(cell).backgroundColor === transparent))],
        TRANSPARENT,
      ),
    })

    await page.route(CLIENT_SCRIPT, (route) => route.abort())
    await page.goto(ROUTES.ADMIN.USERS.ALL, { waitUntil: "load" })
    expect(await pinning()).toEqual({ inset: endInset, seeThrough: [seeThrough] })

    await page.unroute(CLIENT_SCRIPT)
    await appPage.open(ROUTES.ADMIN.USERS.ALL)
    await waitForHydration(actions)
    await expect.poll(pinning).toEqual({ inset: endInset, seeThrough: [seeThrough] })
  })
}

test("the admin course form keeps one language control, and its list reaches every language, at every width", async ({ appPage, page }) => {
  await signInAsAdmin(page)

  for (const viewport of TEXT_LAYOUT_VIEWPORTS) {
    await page.setViewportSize(viewport)
    await appPage.open(`${ROUTES.ADMIN.COURSES.INDEX}/${TEST_COURSE.id}`)
    await expect(page.getByRole("tablist")).toHaveCount(0)
    const picker = page.getByRole("button", { name: new RegExp(labels.components.formLanguages.label, "u") })
    await picker.scrollIntoViewIfNeeded()
    await expect(picker).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole("button", { name: labels.components.formLanguages.panel.open })).toBeInViewport({ ratio: 1 })

    await picker.click()
    await expect(page.getByRole("option")).toHaveCount(I18N.SUPPORTED_LOCALES.length)
    await expect(page.getByRole("listbox")).toBeInViewport({ ratio: 1 })
    await page.keyboard.press("Escape")
  }
})

test("the landing page's command builder keeps every option and label whole, clear of the others and inside the window", async ({
  page,
}) => {
  const builder = page.locator(`#${MARKETING_SECTION_IDS.CLI}`)

  for (const viewport of TEXT_LAYOUT_VIEWPORTS) {
    await page.setViewportSize(viewport)
    await page.goto("/", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await builder.scrollIntoViewIfNeeded()
    await expect(builder.getByRole("radiogroup").first()).toBeVisible()
    await fontsLoaded(page)

    expect(await textLayoutProblems(builder), `command builder at ${String(viewport.width)}px`).toStrictEqual(CLEAR)
  }
})

test("the landing page's command builder fits every question label in its column, in every locale", async ({ page }) => {
  const builder = page.locator(`#${MARKETING_SECTION_IDS.CLI}`)
  await page.setViewportSize(DESKTOP_VIEWPORT)

  for (const locale of I18N.SUPPORTED_LOCALES) {
    await page.goto(locale === I18N.DEFAULT_LOCALE ? "/" : `/${locale}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await builder.scrollIntoViewIfNeeded()
    await expect(builder.getByRole("radiogroup").first()).toBeVisible()
    await fontsLoaded(page)

    const cutLabels = await builder
      .locator("dt")
      .evaluateAll((headers) => headers.filter((label) => label.scrollWidth > label.clientWidth).map((label) => label.textContent))
    expect(cutLabels, locale).toStrictEqual([])
  }
})
