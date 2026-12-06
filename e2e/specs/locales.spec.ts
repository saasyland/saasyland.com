import { readFileSync } from "node:fs"

import * as zod from "zod"

import navigationMessages from "../../messages/en-US/components.custom.navigation.json" with { type: "json" }
import { I18N, type SupportedLocale } from "../../src/integrations/use-intl/i18n.config"
import { getLocaleName } from "../../src/modules/_core/constants/locale"
import { expect, test } from "../fixtures/test"

const legalPages = ["privacy", "terms", "refunds", "licence"] as const
const legalPageSchema = zod.object({ title: zod.string() })
const SWITCHED_LOCALE: SupportedLocale = "pl-PL"

for (const locale of I18N.SUPPORTED_LOCALES) {
  const prefix = locale === I18N.DEFAULT_LOCALE ? "" : `/${locale}`
  test(`${locale}: canonical language, mobile layout, and all legal documents`, async ({ appPage, page }) => {
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(`/${locale.split("-")[0]}`)
    await appPage.waitForAppReady()
    await appPage.waitForHydration(page.getByRole("main"))
    await expect(page).toHaveURL(new RegExp(`${prefix}/?$`, "u"))
    await expect(page.locator("html")).toHaveAttribute("lang", locale)
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    const localeSwitch = page.locator("footer details")
    await expect(localeSwitch).toHaveCount(1)
    await localeSwitch.locator("summary").click()
    await expect(localeSwitch).toHaveAttribute("open", "")
    await expect(localeSwitch.getByRole("link")).toHaveCount(I18N.SUPPORTED_LOCALES.length)
    await expect(localeSwitch.locator('a[aria-current="true"]')).toHaveAttribute("hreflang", locale)
    await page.keyboard.press("Escape")
    await expect(localeSwitch).not.toHaveAttribute("open")
    for (const slug of legalPages) {
      const messages = legalPageSchema.parse(JSON.parse(readFileSync(`messages/${locale}/pages.legal.${slug}.json`, "utf8")))
      await page.locator(`footer a[href="${prefix}/${slug}"]`).click()
      await expect(page).toHaveURL(new RegExp(`${prefix}/${slug}$`, "u"))
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(messages.title)
      await expect(page.locator("html")).toHaveAttribute("lang", locale)
      await expect(page.locator('head link[rel="alternate"][hreflang]')).toHaveCount(I18N.SUPPORTED_LOCALES.length + 1)
    }
    expect(errors).toEqual([])
  })

  test(`${locale}: localized docs and blog retain their language after navigation`, async ({ appPage, page }) => {
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    await page.goto(`${prefix}/docs/getting-started`)
    await appPage.waitForAppReady()
    await appPage.waitForHydration(page.getByRole("main"))
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    await page.locator(`a[href="${prefix}/docs/getting-started/installation"]`).first().click()
    await expect(page).toHaveURL(new RegExp(`${prefix}/docs/getting-started/installation$`, "u"))
    await appPage.waitForAppReady()
    await expect(page.locator("html")).toHaveAttribute("lang", locale)
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    await page.goto(`${prefix}/blog`)
    await appPage.waitForAppReady()
    await page.locator(`main h3 a[href^="${prefix}/blog/"]`).first().click()
    await expect(page).toHaveURL(new RegExp(`${prefix}/blog/.+`, "u"))
    await appPage.waitForAppReady()
    await expect(page.locator("html")).toHaveAttribute("lang", locale)
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    await expect(page.locator('head link[rel="canonical"]')).toHaveCount(1)
    await expect(page.locator('head link[rel="alternate"][hreflang]')).toHaveCount(I18N.SUPPORTED_LOCALES.length + 1)
    expect(errors).toEqual([])
  })
}

test("choosing a language in the footer's switcher opens the same page in that language", async ({ appPage, page }) => {
  const path = "/docs/getting-started/installation"
  const choose = async (locale: SupportedLocale): Promise<void> => {
    const localeSwitch = page.locator("footer details")
    await localeSwitch.locator("summary").click()
    await localeSwitch.locator(`a[hreflang="${locale}"]`).click()
    await appPage.waitForAppReady()
    await expect(page.locator("html")).toHaveAttribute("lang", locale)
    await expect(localeSwitch.locator('a[aria-current="true"]')).toHaveAttribute("hreflang", locale)
  }
  await page.goto(path)
  await appPage.waitForAppReady()
  await appPage.waitForHydration(page.locator("footer"))

  await choose(SWITCHED_LOCALE)
  await expect(page).toHaveURL(`/${SWITCHED_LOCALE}${path}`)

  await choose(I18N.DEFAULT_LOCALE)
  await expect(page).toHaveURL(path)
})

test("choosing a language in the header's globe opens the same page in that language", async ({ appPage, page }) => {
  const path = "/docs/getting-started/installation"
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(path)
  await appPage.waitForAppReady()

  const globe = page.getByRole("banner").locator("details")
  await globe.locator("summary").click()
  await expect(globe.getByRole("link")).toHaveCount(I18N.SUPPORTED_LOCALES.length)
  await globe.locator(`a[hreflang="${SWITCHED_LOCALE}"]`).click()

  await expect(page).toHaveURL(`/${SWITCHED_LOCALE}${path}`)
  await expect(page.locator("html")).toHaveAttribute("lang", SWITCHED_LOCALE)
  await expect(page.getByRole("banner").locator('details a[aria-current="true"]')).toHaveAttribute("hreflang", SWITCHED_LOCALE)
})

test("choosing a language in the mobile menu opens the same page in that language", async ({ appPage, page }) => {
  const path = "/docs/getting-started/installation"
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(path)
  await appPage.waitForAppReady()
  await appPage.waitForHydration(page.getByRole("banner"))

  await page.getByRole("banner").getByRole("button", { name: navigationMessages.openMenu }).click()
  const menu = page.getByRole("dialog", { name: navigationMessages.menu })
  await menu.getByRole("button", { name: getLocaleName(I18N.DEFAULT_LOCALE) }).click()
  await page.getByRole("option", { exact: true, name: getLocaleName(SWITCHED_LOCALE) }).click()

  await expect(page).toHaveURL(`/${SWITCHED_LOCALE}${path}`)
  await expect(page.locator("html")).toHaveAttribute("lang", SWITCHED_LOCALE)
})
