import repositoryStars from "../../messages/en-US/components.custom.repository-stars.json" with { type: "json" }
import pricingFacts from "../../messages/en-US/pages.landing.pricing.repository-facts.json" with { type: "json" }
import proof from "../../messages/en-US/pages.landing.proof.json" with { type: "json" }
import { MARKETING_SECTION_IDS } from "../../src/data/navigation.constants"
import { APP_GITHUB_STARGAZERS_URL, APP_GITHUB_URL } from "../../src/presentation/branding"
import { ROUTES } from "../../src/routes"
import { expect, test } from "../fixtures/test"

const NO_BREAK_SPACE = "\u00A0"

const LINKS_WITH_STARS = 2

test("the hero links the open-source page and the free option the repository, each beside the star count the facts grid shows, from the first HTML", async ({ page }) => {
  const document = await page.request.get(ROUTES.HOME)
  await page.goto(ROUTES.HOME)

  const fact = page.locator("dl > div").filter({ has: page.getByText(proof.facts.stars.label, { exact: true }) })
  const stars = await fact.getByRole("definition").first().textContent()
  expect(stars).toMatch(/^\d[\d,]*$/u)

  const hero = page.locator("#floor")
  const pricing = page.locator(`#${MARKETING_SECTION_IDS.PRICING}`)
  const starCount = new RegExp(`^${String(stars)}\\s`, "u")

  await expect(hero.getByRole("link", { exact: true, name: repositoryStars.openSource })).toHaveAttribute("href", ROUTES.OPEN_SOURCE)
  await expect(hero.getByRole("link", { name: starCount })).toHaveAttribute("href", APP_GITHUB_STARGAZERS_URL)
  await expect(pricing.getByRole("link", { exact: true, name: pricingFacts.free.cta })).toHaveAttribute("href", APP_GITHUB_URL)
  await expect(pricing.getByRole("link", { name: starCount })).toHaveAttribute("href", APP_GITHUB_STARGAZERS_URL)
  expect((await document.text()).split(`${String(stars)}${NO_BREAK_SPACE}stars on GitHub`)).toHaveLength(LINKS_WITH_STARS + 1)
})
