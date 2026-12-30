import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { getLocaleName } from "~/src/modules/_core/utils/locale"

import { readJson } from "~/src/lib/programs/read-json"

import { PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { expect, test } from "~/e2e/fixtures/test"
import localeSwitcherMessages from "~/messages/en-US/components.custom.locale-switcher.json" with { type: "json" }
import navigationMessages from "~/messages/en-US/components.custom.navigation.json" with { type: "json" }

const legalPages = ["privacy", "terms", "refunds", "licence"] as const
const SWITCHED_LOCALE: I18n["locale"] = I18N.SUPPORTED_LOCALE.PL_PL

for (const locale of I18N.SUPPORTED_LOCALES) {
  const prefix = locale === I18N.DEFAULT_LOCALE ? "" : `/${locale}`
  test(`${locale}: canonical language, mobile layout, and all legal documents`, async ({ appPage, page }) => {
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    await page.setViewportSize(PHONE_VIEWPORT)

    await test.step("open the site under the short language code, on a page that fits the phone", async () => {
      await page.goto(`/${new Intl.Locale(locale).language}`)
      await appPage.waitForAppReady()
      await waitForHydration(page.getByRole("main"))
      await expect(page).toHaveURL(new RegExp(`${prefix}/?$`, "u"))
      await expect(page.locator("html")).toHaveAttribute("lang", locale)
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    })

    await test.step("find every language in the footer's menu, with this one marked", async () => {
      const languageButton = page.locator("footer button[popovertarget]")
      const languages = page.locator("footer [popover]")
      await expect(languageButton).toHaveCount(1)
      await languageButton.click()
      await expect(languages).toBeVisible()
      await expect(languages.getByRole("link")).toHaveCount(I18N.SUPPORTED_LOCALES.length)
      await expect(languages.locator('a[aria-current="true"]')).toHaveAttribute("hreflang", locale)
      await page.keyboard.press("Escape")
      await expect(languages).toBeHidden()
    })

    await test.step("read every legal document in this language", async () => {
      for (const slug of legalPages) {
        const messages = readJson({ path: `messages/${locale}/pages.legal.${slug}.json`, schema: e2eZodSchemas.title })
        await page.locator(`footer a[href="${prefix}/${slug}"]`).click()
        await expect(page).toHaveURL(new RegExp(`${prefix}/${slug}$`, "u"))
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(messages.title)
        await expect(page.locator("html")).toHaveAttribute("lang", locale)
        await expect(page.locator('head link[rel="alternate"][hreflang]')).toHaveCount(I18N.SUPPORTED_LOCALES.length + 1)
      }
    })

    expect(errors).toStrictEqual([])
  })

  test(`${locale}: localized docs and blog retain their language after navigation`, async ({ appPage, page }) => {
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))

    await test.step("go from one docs page to the next", async () => {
      await page.goto(`${prefix}/docs/getting-started`)
      await appPage.waitForAppReady()
      await waitForHydration(page.getByRole("main"))
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
      await page.locator(`a[href="${prefix}/docs/getting-started/installation"]`).first().click()
      await expect(page).toHaveURL(new RegExp(`${prefix}/docs/getting-started/installation$`, "u"))
      await appPage.waitForAppReady()
      await expect(page.locator("html")).toHaveAttribute("lang", locale)
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    })

    await test.step("go from the blog to a post, which names its address in every language", async () => {
      await page.goto(`${prefix}/blog`)
      await appPage.waitForAppReady()
      await page.locator(`main h3 a[href^="${prefix}/blog/"]`).first().click()
      await expect(page).toHaveURL(new RegExp(`${prefix}/blog/.+`, "u"))
      await appPage.waitForAppReady()
      await expect(page.locator("html")).toHaveAttribute("lang", locale)
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
      await expect(page.locator('head link[rel="canonical"]')).toHaveCount(1)
      await expect(page.locator('head link[rel="alternate"][hreflang]')).toHaveCount(I18N.SUPPORTED_LOCALES.length + 1)
    })

    expect(errors).toStrictEqual([])
  })
}

test("choosing a language in the footer's switcher opens the same page in that language", async ({ appPage, page }) => {
  const path = "/docs/getting-started/installation"
  const choose = async (locale: I18n["locale"]): Promise<void> => {
    await page.locator("footer button[popovertarget]").click()
    await page.locator(`footer [popover] a[hreflang="${locale}"]`).click()
    await appPage.waitForAppReady()
    await expect(page.locator("html")).toHaveAttribute("lang", locale)
    await expect(page.locator('footer [popover] a[aria-current="true"]')).toHaveAttribute("hreflang", locale)
  }
  await page.goto(path)
  await appPage.waitForAppReady()
  await waitForHydration(page.locator("footer"))

  await choose(SWITCHED_LOCALE)
  await expect(page).toHaveURL(`/${SWITCHED_LOCALE}${path}`)

  await choose(I18N.DEFAULT_LOCALE)
  await expect(page).toHaveURL(path)
})

test("the footer's language menu opens and leads to the same page in another language with JavaScript turned off", async ({
  pageWithoutJavaScript,
}) => {
  const path = "/docs/getting-started/installation"
  const languages = pageWithoutJavaScript.locator("footer [popover]")
  await pageWithoutJavaScript.goto(path)

  await pageWithoutJavaScript.locator("footer button[popovertarget]").click()
  await expect(languages).toBeVisible()
  await languages.locator(`a[hreflang="${SWITCHED_LOCALE}"]`).click()

  await expect(pageWithoutJavaScript).toHaveURL(`/${SWITCHED_LOCALE}${path}`)
  await expect(pageWithoutJavaScript.locator("html")).toHaveAttribute("lang", SWITCHED_LOCALE)
})

test("choosing a language in the header's globe opens the same page in that language", async ({ appPage, page }) => {
  const path = "/docs/getting-started/installation"
  await page.setViewportSize({ height: 900, width: 1440 })
  await page.goto(path)
  await appPage.waitForAppReady()

  const globe = page.getByRole("banner").locator("[popover]")
  await page
    .getByRole("banner")
    .getByRole("button", { exact: true, name: `${localeSwitcherMessages.label}: ${getLocaleName(I18N.DEFAULT_LOCALE)}` })
    .click()
  await expect(globe.getByRole("link")).toHaveCount(I18N.SUPPORTED_LOCALES.length)
  await globe.locator(`a[hreflang="${SWITCHED_LOCALE}"]`).click()

  await expect(page).toHaveURL(`/${SWITCHED_LOCALE}${path}`)
  await expect(page.locator("html")).toHaveAttribute("lang", SWITCHED_LOCALE)
  await expect(globe.locator('a[aria-current="true"]')).toHaveAttribute("hreflang", SWITCHED_LOCALE)
})

test("choosing a language in the mobile menu opens the same page in that language", async ({ appPage, page }) => {
  const path = "/docs/getting-started/installation"
  await page.setViewportSize(PHONE_VIEWPORT)
  await page.goto(path)
  await appPage.waitForAppReady()
  await waitForHydration(page.getByRole("banner"))

  await page.getByRole("banner").getByRole("button", { name: navigationMessages.openMenu }).click()
  const menu = page.getByRole("dialog", { name: navigationMessages.menu })
  await menu.getByRole("button", { name: getLocaleName(I18N.DEFAULT_LOCALE) }).click()
  await page.getByRole("option", { exact: true, name: getLocaleName(SWITCHED_LOCALE) }).click()

  await expect(page).toHaveURL(`/${SWITCHED_LOCALE}${path}`)
  await expect(page.locator("html")).toHaveAttribute("lang", SWITCHED_LOCALE)
})
