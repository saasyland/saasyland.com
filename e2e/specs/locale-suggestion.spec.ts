import type { Page } from "@playwright/test"

import germanSuggestion from "../../messages/de-DE/locale-suggestion.json" with { type: "json" }
import type { SupportedLocale } from "../../src/integrations/use-intl/i18n.config"
import { LOCALE_SUGGESTION_STORAGE } from "../../src/lib/locale-suggestion"
import { expect, test } from "../fixtures/test"

const GERMAN: SupportedLocale = "de-DE"
const PATH = "/docs/getting-started/installation"
const IDLE_WAIT_MS = 2000

test.use({ locale: GERMAN, localeSuggestionEnabled: true })

const suggestion = (page: Page) => page.getByRole("complementary", { name: germanSuggestion.label })

const storedChoice = async (page: Page): Promise<string | null> =>
  page.evaluate((key) => localStorage.getItem(key), LOCALE_SUGGESTION_STORAGE.KEY)

const waitPastIdle = async (page: Page): Promise<void> => {
  await page.evaluate(async (delay) => new Promise((resolve) => setTimeout(resolve, delay)), IDLE_WAIT_MS)
}

test("a browser that prefers German is offered the English page in German, and the offer opens the German page", async ({ appPage, page }) => {
  await page.goto(PATH)
  await appPage.waitForAppReady()

  const card = suggestion(page)
  await expect(card).toBeVisible()
  await expect(card).toHaveAttribute("lang", GERMAN)
  await expect(card).toContainText(germanSuggestion.message)

  await card.getByRole("link", { name: germanSuggestion.switch }).click()

  await expect(page).toHaveURL(`/${GERMAN}${PATH}`)
  await expect(page.locator("html")).toHaveAttribute("lang", GERMAN)
  expect(await storedChoice(page)).toBe(LOCALE_SUGGESTION_STORAGE.SETTLED)
  await waitPastIdle(page)
  await expect(suggestion(page)).toHaveCount(0)
})

test("a dismissed offer stays away after a reload", async ({ appPage, page }) => {
  await page.goto(PATH)
  await appPage.waitForAppReady()

  await suggestion(page).getByRole("button", { name: germanSuggestion.close }).click()
  await expect(suggestion(page)).toHaveCount(0)
  expect(await storedChoice(page)).toBe(LOCALE_SUGGESTION_STORAGE.SETTLED)

  await page.reload()
  await appPage.waitForAppReady()
  await appPage.waitForHydration(page.getByRole("main"))
  await waitPastIdle(page)
  await expect(suggestion(page)).toHaveCount(0)
})

test("Escape closes the offer from the keyboard", async ({ appPage, page }) => {
  await page.goto(PATH)
  await appPage.waitForAppReady()

  const card = suggestion(page)
  await card.getByRole("link", { name: germanSuggestion.switch }).focus()
  await page.keyboard.press("Escape")

  await expect(card).toHaveCount(0)
  expect(await storedChoice(page)).toBe(LOCALE_SUGGESTION_STORAGE.SETTLED)
})

test("a browser that prefers the page's language is offered nothing", async ({ appPage, page }) => {
  await page.goto(`/${GERMAN}${PATH}`)
  await appPage.waitForAppReady()
  await appPage.waitForHydration(page.getByRole("main"))
  await waitPastIdle(page)

  await expect(suggestion(page)).toHaveCount(0)
  expect(await storedChoice(page)).toBeNull()
})
