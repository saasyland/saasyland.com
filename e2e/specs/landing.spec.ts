import type { Page, Route } from "@playwright/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"

import { DESKTOP_VIEWPORT, PHONE_VIEWPORT, SMALL_PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { boxOf } from "~/e2e/fixtures/box"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { expect, test } from "~/e2e/fixtures/test"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import pricing from "~/messages/en-US/components.custom.pricing.json" with { type: "json" }
import landing from "~/messages/en-US/pages.landing.json" with { type: "json" }
import openSource from "~/messages/en-US/pages.open-source.json" with { type: "json" }
import tanstackStart from "~/messages/en-US/pages.tanstack-start.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const MOTION_FEATURES_CHUNK = new RegExp(String.raw`${STATIC_FILES.PATH_PREFIX.BUILD}motion\.features-[\w-]+\.js$`, "u")
const POLISH = I18N.SUPPORTED_LOCALE.PL_PL
const BROWSER_TIMEZONE = "Pacific/Kiritimati"
const BROWSER_TIME = new Date("2099-01-01T00:05:00+14:00")

const COPY_BUTTONS = [
  { name: landing.hero.surface.copy, route: ROUTES.HOME },
  { name: landing.cli.copy, route: ROUTES.HOME },
  { name: openSource.command.copy, route: ROUTES.OPEN_SOURCE },
  { name: tanstackStart.command.copy, route: ROUTES.TANSTACK_START },
]

const visibleTierBands = (page: Page): Promise<string[]> =>
  page.locator(`#${ELEMENT_IDS.MARKETING_SECTION.PRICING} div.\\@container h3`).evaluateAll((names) =>
    names.flatMap((name) => {
      const band = name.parentElement?.previousElementSibling

      return band instanceof HTMLElement && band.offsetHeight > 0 ? [band.textContent] : []
    }),
  )

test.describe("landing page", () => {
  test("renders hero, navigation, and primary CTA", async ({ landingPage }) => {
    await landingPage.goto()

    await expect(landingPage.navigation()).toBeVisible()
    await expect(landingPage.heroHeading()).toBeVisible()
    await expect(landingPage.navigationGetStartedLink()).toBeVisible()
    await expect(landingPage.heroGetStartedLink()).toBeVisible()
  })

  test("navbar progress follows scrolling down and back up", async ({ landingPage, page }) => {
    await landingPage.goto()
    const line = landingPage.navigation().locator(':scope > div[aria-hidden="true"]')
    const headerWidth = await landingPage.navigation().evaluate((header) => header.getBoundingClientRect().width)

    await page.waitForFunction(() => document.documentElement.scrollHeight > window.innerHeight)

    for (const progress of [0.25, 0.75, 0.1, 0]) {
      await expect
        .poll(async () => {
          await page.evaluate((fraction) => {
            const scrollHeight = document.documentElement.scrollHeight - window.innerHeight
            window.scrollTo({ behavior: "instant", top: scrollHeight * fraction })
          }, progress)

          const { width } = await boxOf(line)

          return width
        })
        .toBeCloseTo(headerWidth * progress, -1)
      await expect(line).toHaveCSS("height", "1px")
    }
  })

  test("prefixed locale route renders localized landing page", async ({ landingPage, page }) => {
    await landingPage.goto("/pl")

    await expect(page).toHaveURL(new RegExp(`/${POLISH}/?$`, "u"))
    await expect(landingPage.heroHeading()).toBeVisible()
    await expect(page.locator("html")).toHaveAttribute("lang", POLISH)
    expect(await page.context().cookies()).toStrictEqual(
      expect.arrayContaining([expect.objectContaining({ name: I18N.COOKIE_NAME, value: POLISH })]),
    )
  })

  test("on a 360 px phone, every pricing option fits its column in every locale, so the page never scrolls sideways", async ({
    landingPage,
    page,
  }) => {
    await page.setViewportSize(SMALL_PHONE_VIEWPORT)
    for (const locale of I18N.SUPPORTED_LOCALES) {
      await landingPage.goto(localizePathname({ locale, pathname: ROUTES.HOME }))
      const section = page.locator(`#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`)
      await section.scrollIntoViewIfNeeded()
      await page.evaluate(async () => {
        await document.fonts.ready
      })

      const options = section.locator("li")
      await expect(options, locale).not.toHaveCount(0)
      const wider = await options.evaluateAll((cards) =>
        cards
          .filter((card) => card.getBoundingClientRect().right > (card.parentElement?.getBoundingClientRect().right ?? 0))
          .map((card) => card.textContent),
      )
      expect(wider, locale).toStrictEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
        locale,
      ).toBeLessThanOrEqual(0)
    }
  })

  test("the tier cards share the Recommended band's row in three columns, and on a phone only the recommended card opens with it", async ({
    landingPage,
    page,
  }) => {
    await page.setViewportSize(DESKTOP_VIEWPORT)
    await landingPage.goto()
    expect(await visibleTierBands(page)).toStrictEqual(["", pricing.recommended, ""])

    await page.setViewportSize(PHONE_VIEWPORT)
    expect(await visibleTierBands(page)).toStrictEqual([pricing.recommended])
  })

  test("shows the hero's poster and plays its video in the page's language", async ({ landingPage, page }) => {
    const heroMedia = async (path: string): Promise<(string | null)[]> => {
      await landingPage.goto(path)
      const loop = page.locator("div:has(> video)").first()

      return Promise.all([loop.locator("source").getAttribute("src"), loop.locator("img").getAttribute("src")])
    }

    const [englishVideo, englishPoster] = await heroMedia(ROUTES.HOME)
    const [polishVideo, polishPoster] = await heroMedia(`/${POLISH}`)

    expect(polishVideo).toMatch(/\.webm$/u)
    expect(polishVideo).not.toBe(englishVideo)
    expect(polishPoster).toMatch(/\.webp$/u)
    expect(polishPoster).not.toBe(englishPoster)
  })
})

test.describe("server rendering and client navigation", () => {
  test("pricing navigates to sign-up without reloading the document", async ({ appPage, page }) => {
    await page.goto("/")
    await appPage.waitForAppReady()
    await page.evaluate(() => (document.documentElement.dataset["navigationProbe"] = "same-document"))
    await page.locator('#pricing a[href^="/auth/sign-up"]').first().click()
    await page.waitForURL((url) => url.pathname.endsWith(ROUTES.AUTH.SIGN_UP))
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    await expect(page.locator("html")).toHaveAttribute("data-navigation-probe", "same-document")
  })

  test("landing keeps its responsive styles after visiting the docs", async ({ appPage, page }) => {
    await page.goto("/")
    await appPage.waitForAppReady()
    await page.locator('header a[href="/docs"]').first().click()
    await expect(page.getByRole("heading", { level: 1, name: "Documentation" })).toBeVisible()
    await page.locator('a[href="/"]:visible').first().click()
    await page.waitForURL((url) => url.pathname === "/")
    await expect(page.locator("h1 svg")).toBeVisible()
    await expect(page.locator('header a[href="/docs"]').first()).toBeVisible()
  })
})

test.describe("a page that is still loading", () => {
  test("reports no error when a visitor leaves while its animations load", async ({ landingPage, page }) => {
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    const features = Promise.withResolvers<Route>()
    await page.route(MOTION_FEATURES_CHUNK, (route) => {
      features.resolve(route)
    })
    await landingPage.goto()

    await landingPage.leaveWhileLoading({ destination: ROUTES.PRIVACY, loading: await features.promise })

    await expect(page).toHaveURL(ROUTES.PRIVACY)
    expect(errors).toStrictEqual([])
  })
})

test.describe("a browser whose clock reads 1 January of a later year, east of UTC", () => {
  test.use({ timezoneId: BROWSER_TIMEZONE })

  test("hydrates the copyright year the build printed", async ({ appPage, page }) => {
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    await page.clock.setSystemTime(BROWSER_TIME)

    const response = await page.goto("/", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    const html = (await response?.text()) ?? ""
    await appPage.waitForAppReady()
    const footer = page.getByRole("contentinfo")
    await waitForHydration(footer)
    const printed = await footer.getByText(/^© /u).innerText()

    expect(html, `the build printed "${printed}"`).toContain(printed)
    expect(errors).toStrictEqual([])
  })
})

test.describe("copy buttons", () => {
  for (const { name, route } of COPY_BUTTONS) {
    test(`on ${route}, the text beside "${name}" keeps its place while the button, which follows it in the document, is still on its way`, async ({
      appPage,
      page,
    }) => {
      await appPage.open(route)

      const { withButton, withoutButton } = await page.getByRole("button", { exact: true, name }).evaluate((button) => {
        const text = button.previousElementSibling
        const top = () => (text instanceof HTMLElement ? text.offsetTop : 0)
        const before = top()
        button.remove()

        return { withButton: before, withoutButton: top() }
      })

      expect(withButton).toBeGreaterThan(0)
      expect(withoutButton).toBe(withButton)
    })
  }
})
