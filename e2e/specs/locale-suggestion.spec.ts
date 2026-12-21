import type { Locator, Page } from "@playwright/test"
import * as zod from "zod"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { LOCALE_SUGGESTION_ATTRIBUTE, LOCALE_SUGGESTION_STORAGE } from "~/src/modules/_core/constants/locale"

import { DESKTOP_VIEWPORT, PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { COLOR_SCHEMES, accessibilityViolations } from "~/e2e/fixtures/accessibility"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import type { LayoutShift } from "~/e2e/fixtures/layout-shift"
import { expect, test } from "~/e2e/fixtures/test"
import germanSuggestion from "~/messages/de-DE/locale-suggestion.json" with { type: "json" }
import navigation from "~/messages/en-US/components.custom.navigation.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const GERMAN: SupportedLocale = "de-DE"
const PATH = "/docs/getting-started/installation"
const IDLE_WAIT_MS = 2000
const BANNER_HEIGHT = 36
const PHONE = { hasTouch: true, isMobile: true, viewport: PHONE_VIEWPORT }
const ALIGNED_VIEWPORTS = [PHONE_VIEWPORT, DESKTOP_VIEWPORT, { height: 1080, width: 1920 }] as const
const LOAD_RECORD = "__localeSuggestionLoad"

const movedElementSchema = zod.object({ down: zod.number(), element: zod.string() })

const loadRecordSchema = zod.object({
  moved: zod.array(movedElementSchema),
  suggestedBeforeHeader: zod.string().nullish(),
})

type LoadRecord = zod.infer<typeof loadRecordSchema>

test.use({ locale: GERMAN, localeSuggestionEnabled: true })

const suggestion = (page: Page): Locator => page.getByRole("complementary", { name: germanSuggestion.label })

const header = (page: Page): Locator => page.getByRole("banner")

const storedChoice = (page: Page): Promise<string | null> =>
  page.evaluate((key) => localStorage.getItem(key), LOCALE_SUGGESTION_STORAGE.KEY)

const suggested = (page: Page): Promise<string | null> =>
  page.evaluate((attribute) => document.documentElement.getAttribute(attribute), LOCALE_SUGGESTION_ATTRIBUTE)

const waitPastIdle = async (page: Page): Promise<void> => {
  await page.waitForFunction((openFor) => performance.now() >= openFor, IDLE_WAIT_MS)
}

const top = async (locator: Locator): Promise<number> => {
  const box = await locator.boundingBox()

  return box?.y ?? Number.NaN
}

const recordLoad = ({ attribute, key }: { readonly attribute: string; readonly key: string }): void => {
  const record: LoadRecord = { moved: [] }
  Reflect.set(globalThis, key, record)
  const describe = (node: Node | null): string => {
    const element = node instanceof Text ? node.parentElement : node

    return element instanceof Element ? element.outerHTML.slice(0, 160) : (element?.nodeName ?? "a removed node")
  }
  new PerformanceObserver((list) => {
    for (const { sources } of list.getEntries().filter((entry): entry is LayoutShift => entry.entryType === "layout-shift")) {
      for (const { currentRect, node, previousRect } of sources) {
        record.moved.push({ down: currentRect.y - previousRect.y, element: describe(node) })
      }
    }
  }).observe({ buffered: true, type: "layout-shift" })
  const watcher = new MutationObserver(() => {
    if (document.querySelector("header")) {
      watcher.disconnect()
      record.suggestedBeforeHeader = document.documentElement.getAttribute(attribute)
    }
  })
  watcher.observe(document, { childList: true, subtree: true })
}

for (const path of [ROUTES.HOME, PATH]) {
  test(`${path} shows the offer above the header from the first paint and pushes nothing down while it loads`, async ({
    appPage,
    browserName,
    page,
  }) => {
    test.info().skip(browserName !== "chromium", "Layout shift entries are a Chromium API")
    await page.setViewportSize(DESKTOP_VIEWPORT)
    await page.addInitScript(recordLoad, { attribute: LOCALE_SUGGESTION_ATTRIBUTE, key: LOAD_RECORD })

    await page.goto(path)
    await appPage.waitForAppReady()
    await waitForHydration(header(page))
    await waitPastIdle(page)

    const record = loadRecordSchema.parse(await page.evaluate((key): unknown => Reflect.get(globalThis, key), LOAD_RECORD))
    expect(record.suggestedBeforeHeader).toBe(GERMAN)
    await expect(suggestion(page)).toBeVisible()
    expect(await top(suggestion(page))).toBe(0)
    expect(await top(header(page))).toBe(BANNER_HEIGHT)
    expect(record.moved.filter(({ down }) => down !== 0)).toEqual([])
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
  expect(await storedChoice(page)).toBe(LOCALE_SUGGESTION_STORAGE.SETTLED)
  expect(await suggested(page)).toBeNull()
  await expect(suggestion(page)).toHaveCount(0)
})

test("a dismissed offer stays away after a reload", async ({ appPage, page }) => {
  await page.goto(PATH)
  await appPage.waitForAppReady()
  await waitForHydration(header(page))

  await suggestion(page).getByRole("button", { name: germanSuggestion.close }).click()
  await expect(suggestion(page)).toHaveCount(0)
  expect(await top(header(page))).toBe(0)
  expect(await storedChoice(page)).toBe(LOCALE_SUGGESTION_STORAGE.SETTLED)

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
  expect(await storedChoice(page)).toBe(LOCALE_SUGGESTION_STORAGE.SETTLED)
})

test("a browser that prefers the page's language is offered nothing", async ({ appPage, page }) => {
  await page.goto(`/${GERMAN}${PATH}`)
  await appPage.waitForAppReady()
  await waitForHydration(page.getByRole("main"))
  await waitPastIdle(page)

  await expect(suggestion(page)).toHaveCount(0)
  expect(await suggested(page)).toBeNull()
  expect(await top(header(page))).toBe(0)
  expect(await storedChoice(page)).toBeNull()
})

test("on a desktop the offer's close button ends where the header's last control ends", async ({ appPage, page }) => {
  await page.setViewportSize(DESKTOP_VIEWPORT)
  await page.goto(ROUTES.HOME)
  await appPage.waitForAppReady()

  const close = await suggestion(page).getByRole("button", { name: germanSuggestion.close }).locator("svg").boundingBox()
  const startBuilding = await header(page).getByRole("link", { name: navigation.getStarted }).boundingBox()

  expect((close?.x ?? 0) + (close?.width ?? 0)).toBeCloseTo((startBuilding?.x ?? 0) + (startBuilding?.width ?? 0), 0)
  await expect(suggestion(page).getByText(germanSuggestion.message)).toBeVisible()
})

for (const viewport of ALIGNED_VIEWPORTS) {
  test(`at ${String(viewport.width)}px the offer starts where the header's logo starts`, async ({ appPage, page }) => {
    await page.setViewportSize(viewport)
    await page.goto(ROUTES.HOME)
    await appPage.waitForAppReady()

    const icon = await suggestion(page).locator("p svg").first().boundingBox()
    const logo = await header(page).getByRole("link").first().boundingBox()

    expect(icon?.x ?? 0).toBeCloseTo(logo?.x ?? 0, 0)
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

    const close = await suggestion(page).getByRole("button", { name: germanSuggestion.close }).locator("svg").boundingBox()
    const menu = await header(page).getByRole("button", { name: navigation.openMenu }).locator("svg").boundingBox()

    expect((close?.x ?? 0) + (close?.width ?? 0) / 2).toBeCloseTo((menu?.x ?? 0) + (menu?.width ?? 0) / 2, 0)
    expect(await top(suggestion(page))).toBe(0)
    expect(await top(header(page))).toBe(BANNER_HEIGHT)
    await expect(suggestion(page).getByRole("link", { name: germanSuggestion.switch })).toBeVisible()
    await expect(suggestion(page).getByText(germanSuggestion.message)).toBeHidden()

    await suggestion(page).getByRole("button", { name: germanSuggestion.close }).tap()
    await expect(suggestion(page)).toHaveCount(0)
    expect(await top(header(page))).toBe(0)
    expect(await storedChoice(page)).toBe(LOCALE_SUGGESTION_STORAGE.SETTLED)
  })
})

for (const colorScheme of COLOR_SCHEMES) {
  test(`the offer meets WCAG 2.2 AA in the ${colorScheme} theme`, async ({ appPage, page }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto(PATH)
    await appPage.waitForAppReady()

    await expect(suggestion(page)).toBeVisible()
    expect(await accessibilityViolations(page)).toEqual([])
  })
}
