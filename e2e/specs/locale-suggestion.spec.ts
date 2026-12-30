import type { Locator, Page } from "@playwright/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { DESKTOP_VIEWPORT, PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { COLOR_SCHEMES, accessibilityViolations } from "~/e2e/fixtures/accessibility"
import { boxOf, topOf } from "~/e2e/fixtures/box"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { layoutShifts, recordLayoutShifts } from "~/e2e/fixtures/layout-shifts"
import { pageRecord } from "~/e2e/fixtures/page-record"
import { expect, test } from "~/e2e/fixtures/test"
import germanSuggestion from "~/messages/de-DE/locale-suggestion.json" with { type: "json" }
import navigation from "~/messages/en-US/components.custom.navigation.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const GERMAN: I18n["locale"] = I18N.SUPPORTED_LOCALE.DE_DE
const PATH = "/docs/getting-started/installation"
const IDLE_WAIT_MS = 2000
const BANNER_HEIGHT = 36
const PHONE = { hasTouch: true, isMobile: true, viewport: PHONE_VIEWPORT }
const ALIGNED_VIEWPORTS = [PHONE_VIEWPORT, DESKTOP_VIEWPORT, { height: 1080, width: 1920 }] as const
const SUGGESTED_BEFORE_HEADER = "__suggestedBeforeHeader"

test.use({ locale: GERMAN, localeSuggestionEnabled: true })

const suggestion = (page: Page): Locator => page.getByRole("complementary", { name: germanSuggestion.label })

const header = (page: Page): Locator => page.getByRole("banner")

const storedChoice = (page: Page): Promise<string | null> => page.evaluate((key) => localStorage.getItem(key), I18N.SUGGESTION.STORAGE.KEY)

const suggested = (page: Page): Promise<string | null> =>
  page.evaluate((attribute) => document.documentElement.getAttribute(attribute), I18N.SUGGESTION.ATTRIBUTE)

const waitPastIdle = async (page: Page): Promise<void> => {
  await page.waitForFunction((openFor) => performance.now() >= openFor, IDLE_WAIT_MS)
}

const recordSuggestedBeforeHeader = ({ attribute, key }: { readonly attribute: string; readonly key: string }): void => {
  const watcher = new MutationObserver(() => {
    if (document.querySelector("header")) {
      watcher.disconnect()
      Reflect.set(globalThis, key, document.documentElement.getAttribute(attribute))
    }
  })
  watcher.observe(document, { childList: true, subtree: true })
}

for (const path of [ROUTES.HOME, PATH]) {
  test(`${path} shows the offer above the header from the first paint and pushes nothing down while it loads`, async ({
    appPage,
    page,
  }) => {
    await page.setViewportSize(DESKTOP_VIEWPORT)
    await page.addInitScript(recordSuggestedBeforeHeader, { attribute: I18N.SUGGESTION.ATTRIBUTE, key: SUGGESTED_BEFORE_HEADER })
    await recordLayoutShifts({ page })

    await page.goto(path)
    await appPage.waitForAppReady()
    await waitForHydration(header(page))
    await waitPastIdle(page)

    expect(await pageRecord({ key: SUGGESTED_BEFORE_HEADER, page, schema: e2eZodSchemas.text })).toBe(GERMAN)
    await expect(suggestion(page)).toBeVisible()
    expect(await topOf(suggestion(page))).toBe(0)
    expect(await topOf(header(page))).toBe(BANNER_HEIGHT)
    const shifts = await layoutShifts(page)
    expect(shifts.filter(({ down }) => down !== 0)).toStrictEqual([])
  })
}

test("a browser that prefers German is offered the English page in German, and the offer opens the German page", async ({
  appPage,
  page,
}) => {
  await page.goto(PATH)
  await appPage.waitForAppReady()

  const offer = suggestion(page)
  await expect(offer).toBeVisible()
  await expect(offer).toHaveAttribute("lang", GERMAN)
  await expect(offer).toContainText(germanSuggestion.message)
  await expect(page.locator("aside[lang]:visible")).toHaveCount(1)

  await offer.getByRole("link", { name: germanSuggestion.switch }).click()

  await expect(page).toHaveURL(`/${GERMAN}${PATH}`)
  await expect(page.locator("html")).toHaveAttribute("lang", GERMAN)
  expect(await storedChoice(page)).toBe(I18N.SUGGESTION.STORAGE.SETTLED)
  expect(await suggested(page)).toBeNull()
  await expect(suggestion(page)).toHaveCount(0)
})

test("a dismissed offer stays away after a reload", async ({ appPage, page }) => {
  await page.goto(PATH)
  await appPage.waitForAppReady()
  await waitForHydration(header(page))

  await suggestion(page).getByRole("button", { name: germanSuggestion.close }).click()
  await expect(suggestion(page)).toHaveCount(0)
  expect(await topOf(header(page))).toBe(0)
  expect(await storedChoice(page)).toBe(I18N.SUGGESTION.STORAGE.SETTLED)

  await page.reload()
  await appPage.waitForAppReady()
  await waitForHydration(page.getByRole("main"))
  await waitPastIdle(page)
  await expect(suggestion(page)).toHaveCount(0)
  expect(await suggested(page)).toBeNull()
})

test("Escape closes the offer from the keyboard", async ({ appPage, page }) => {
  await page.goto(PATH)
  await appPage.waitForAppReady()
  await waitForHydration(header(page))

  const offer = suggestion(page)
  await offer.getByRole("link", { name: germanSuggestion.switch }).focus()
  await page.keyboard.press("Escape")

  await expect(offer).toHaveCount(0)
  expect(await storedChoice(page)).toBe(I18N.SUGGESTION.STORAGE.SETTLED)
})

test("a browser that prefers the page's language is offered nothing", async ({ appPage, page }) => {
  await page.goto(`/${GERMAN}${PATH}`)
  await appPage.waitForAppReady()
  await waitForHydration(page.getByRole("main"))
  await waitPastIdle(page)

  await expect(suggestion(page)).toHaveCount(0)
  expect(await suggested(page)).toBeNull()
  expect(await topOf(header(page))).toBe(0)
  expect(await storedChoice(page)).toBeNull()
})

test("on a desktop the offer's close button ends where the header's last control ends", async ({ appPage, page }) => {
  await page.setViewportSize(DESKTOP_VIEWPORT)
  await page.goto(ROUTES.HOME)
  await appPage.waitForAppReady()

  const close = await boxOf(suggestion(page).getByRole("button", { name: germanSuggestion.close }).locator("svg"))
  const startBuilding = await boxOf(header(page).getByRole("link", { name: navigation.getStarted }))

  expect(close.x + close.width).toBeCloseTo(startBuilding.x + startBuilding.width, 0)
  await expect(suggestion(page).getByText(germanSuggestion.message)).toBeVisible()
})

for (const viewport of ALIGNED_VIEWPORTS) {
  test(`at ${viewport.width}px the offer starts where the header's logo starts`, async ({ appPage, page }) => {
    await page.setViewportSize(viewport)
    await page.goto(ROUTES.HOME)
    await appPage.waitForAppReady()

    const icon = await boxOf(suggestion(page).locator("p svg").first())
    const logo = await boxOf(header(page).getByRole("link").first())

    expect(icon.x).toBeCloseTo(logo.x, 0)
  })
}

test.describe("on a phone", () => {
  test.use(PHONE)

  test("the offer is a single link above the header, with its close button over the menu button, and a tap closes it", async ({
    appPage,
    page,
  }) => {
    await page.goto(ROUTES.HOME)
    await appPage.waitForAppReady()
    await waitForHydration(header(page))

    const close = await boxOf(suggestion(page).getByRole("button", { name: germanSuggestion.close }).locator("svg"))
    const menu = await boxOf(header(page).getByRole("button", { name: navigation.openMenu }).locator("svg"))

    expect(close.x + close.width / 2).toBeCloseTo(menu.x + menu.width / 2, 0)
    expect(await topOf(suggestion(page))).toBe(0)
    expect(await topOf(header(page))).toBe(BANNER_HEIGHT)
    await expect(suggestion(page).getByRole("link", { name: germanSuggestion.switch })).toBeVisible()
    await expect(suggestion(page).getByText(germanSuggestion.message)).toBeHidden()

    await suggestion(page).getByRole("button", { name: germanSuggestion.close }).tap()
    await expect(suggestion(page)).toHaveCount(0)
    expect(await topOf(header(page))).toBe(0)
    expect(await storedChoice(page)).toBe(I18N.SUGGESTION.STORAGE.SETTLED)
  })
})

for (const colorScheme of COLOR_SCHEMES) {
  test(`the offer meets WCAG 2.2 AA in the ${colorScheme} theme`, async ({ appPage, page }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto(PATH)
    await appPage.waitForAppReady()

    await expect(suggestion(page)).toBeVisible()
    expect(await accessibilityViolations(page)).toStrictEqual([])
  })
}
