import sharp from "sharp"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { STAR_COUNT } from "~/src/modules/_core/constants/star-count"
import { THEME } from "~/src/modules/_core/constants/theme"

import { waitForAnimations } from "~/e2e/fixtures/animations"
import { boxOf } from "~/e2e/fixtures/box"
import { expect, test } from "~/e2e/fixtures/test"
import { BasePage } from "~/e2e/pages/base-page"
import repositoryStars from "~/messages/en-US/components.custom.repository-stars.json" with { type: "json" }
import pricingFacts from "~/messages/en-US/pages.landing.pricing.repository-facts.json" with { type: "json" }
import { APP_GITHUB_STARGAZERS_URL, APP_GITHUB_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const SLOTS_WITH_STARS = 3

const SHOWN_COUNTS = new RegExp(`${STAR_COUNT.SLOT}=""[^>]*>(?<count>[^<]*)<`, "gu")

test("the hero links the open-source page and the free option the repository, each beside the star count the facts grid shows, from the first HTML", async ({
  page,
}) => {
  const document = await page.request.get(ROUTES.HOME)
  const text = await document.text()
  const shown = [...text.matchAll(SHOWN_COUNTS)].map(({ groups }) => groups?.["count"])

  expect(shown).toHaveLength(SLOTS_WITH_STARS)
  expect(new Set(shown).size).toBe(1)
  const [stars] = shown
  expect(stars).toMatch(/^\d[\d,]*$/u)

  await page.goto(ROUTES.HOME)

  const hero = page.locator("#floor")
  const pricing = page.locator(`#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`)
  const starCount = `${repositoryStars.starsLabel} ${stars}`

  await expect(hero.getByRole("link", { exact: true, name: repositoryStars.openSource })).toHaveAttribute("href", ROUTES.OPEN_SOURCE)
  await expect(hero.getByRole("link", { exact: true, name: starCount })).toHaveAttribute("href", APP_GITHUB_STARGAZERS_URL)
  await expect(pricing.getByRole("link", { exact: true, name: pricingFacts.free.cta })).toHaveAttribute("href", APP_GITHUB_URL)
  await expect(pricing.getByRole("link", { exact: true, name: starCount })).toHaveAttribute("href", APP_GITHUB_STARGAZERS_URL)
})

test("the hero's GitHub pill keeps the width it has in the first HTML once the page hydrates", async ({ page }) => {
  await page.goto(ROUTES.HOME, { waitUntil: "commit" })
  const pill = page.locator("#floor [data-slot=button-group]").first()
  await expect(pill.locator(`[${STAR_COUNT.SLOT}]`)).not.toBeEmpty()
  const firstPaint = await pill.evaluate((element) => element.getBoundingClientRect().width)

  await new BasePage(page).waitForAppReady()

  expect(await pill.evaluate((element) => element.getBoundingClientRect().width)).toBe(firstPaint)
})

const STAR_ICON = { INK_HEIGHT: 18.715, VIEWBOX: 24 } as const

const INK_SHARE_FLOOR = 0.8

const PENTAGRAM_CENTRE_FROM_TOP = 0.553

const INK_LUMINANCE = 150

const CENTRING_TOLERANCE_PX = 0.6

const SCREENSHOT_SCALE = 2

const inkRows = async ({ from, png, to }: { readonly from: number; readonly png: Buffer; readonly to: number }) => {
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true })
  const columns = [...Array.from({ length: Math.min(to, info.width) }).keys()].slice(from)
  const rows = [...Array.from({ length: info.height }).keys()].filter((row) =>
    columns.some((column) => {
      const offset = (row * info.width + column) * info.channels

      return ((data[offset] ?? 0) + (data[offset + 1] ?? 0) + (data[offset + 2] ?? 0)) / 3 > INK_LUMINANCE
    }),
  )

  return { bottom: Math.max(...rows), top: Math.min(...rows) }
}

test.describe("the star beside the count", () => {
  test.use({ colorScheme: THEME.NAME.DARK, deviceScaleFactor: SCREENSHOT_SCALE })

  test("sits centred on the count's digits, measured on the ink of both", async ({ page }) => {
    await page.goto(ROUTES.HOME)
    const link = page.locator(`#floor a[href="${APP_GITHUB_STARGAZERS_URL}"]`).first()
    await expect(link.locator(`[${STAR_COUNT.SLOT}]`)).not.toBeEmpty()
    await waitForAnimations(page)

    const [box, icon, count] = await Promise.all([boxOf(link), boxOf(link.locator("svg")), boxOf(link.locator(`[${STAR_COUNT.SLOT}]`))])
    const png = await page.screenshot({ clip: box })
    const column = ({ from, width }: { readonly from: number; readonly width: number }) => ({
      from: Math.round((from - box.x) * SCREENSHOT_SCALE),
      to: Math.round((from + width - box.x) * SCREENSHOT_SCALE),
    })
    const star = await inkRows({ png, ...column({ from: icon.x, width: icon.width }) })
    const digits = await inkRows({ png, ...column({ from: count.x, width: count.width }) })
    const starCentre = star.top + PENTAGRAM_CENTRE_FROM_TOP * (star.bottom - star.top)
    const digitsCentre = (digits.top + digits.bottom) / 2

    expect(star.bottom - star.top).toBeGreaterThan(
      ((icon.height * STAR_ICON.INK_HEIGHT) / STAR_ICON.VIEWBOX) * SCREENSHOT_SCALE * INK_SHARE_FLOOR,
    )
    expect(Math.abs(starCentre - digitsCentre) / SCREENSHOT_SCALE).toBeLessThanOrEqual(CENTRING_TOLERANCE_PX)
  })
})
