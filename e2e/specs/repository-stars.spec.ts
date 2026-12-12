import repositoryStars from "../../messages/en-US/components.custom.repository-stars.json" with { type: "json" }
import pricingFacts from "../../messages/en-US/pages.landing.pricing.repository-facts.json" with { type: "json" }
import { STAR_COUNT_SLOT } from "../../src/data/repository-stars"
import { MARKETING_SECTION_IDS } from "../../src/data/navigation.constants"
import { APP_GITHUB_STARGAZERS_URL, APP_GITHUB_URL } from "../../src/presentation/branding"
import { ROUTES } from "../../src/routes"
import { expect, test } from "../fixtures/test"
import { BasePage } from "../pages"

const SLOTS_WITH_STARS = 3

const SHOWN_COUNTS = new RegExp(`${STAR_COUNT_SLOT}=""[^>]*>(?<count>[^<]*)<`, "gu")

test("the hero links the open-source page and the free option the repository, each beside the star count the facts grid shows, from the first HTML", async ({ page }) => {
  const document = await page.request.get(ROUTES.HOME)
  const shown = [...(await document.text()).matchAll(SHOWN_COUNTS)].map(({ groups }) => groups?.["count"])

  expect(shown).toHaveLength(SLOTS_WITH_STARS)
  expect(new Set(shown).size).toBe(1)
  const [stars] = shown
  expect(stars).toMatch(/^\d[\d,]*$/u)

  await page.goto(ROUTES.HOME)

  const hero = page.locator("#floor")
  const pricing = page.locator(`#${MARKETING_SECTION_IDS.PRICING}`)
  const starCount = `${repositoryStars.starsLabel} ${String(stars)}`

  await expect(hero.getByRole("link", { exact: true, name: repositoryStars.openSource })).toHaveAttribute("href", ROUTES.OPEN_SOURCE)
  await expect(hero.getByRole("link", { exact: true, name: starCount })).toHaveAttribute("href", APP_GITHUB_STARGAZERS_URL)
  await expect(pricing.getByRole("link", { exact: true, name: pricingFacts.free.cta })).toHaveAttribute("href", APP_GITHUB_URL)
  await expect(pricing.getByRole("link", { exact: true, name: starCount })).toHaveAttribute("href", APP_GITHUB_STARGAZERS_URL)
})

test("the hero's GitHub pill keeps the width it has in the first HTML once the page hydrates", async ({ page }) => {
  await page.goto(ROUTES.HOME, { waitUntil: "commit" })
  const pill = page.locator("#floor [data-slot=button-group]").first()
  await expect(pill.locator(`[${STAR_COUNT_SLOT}]`)).not.toBeEmpty()
  const firstPaint = await pill.evaluate((element) => element.getBoundingClientRect().width)

  await new BasePage(page).waitForAppReady()

  expect(await pill.evaluate((element) => element.getBoundingClientRect().width)).toBe(firstPaint)
})
