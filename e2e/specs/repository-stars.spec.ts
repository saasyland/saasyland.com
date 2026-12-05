import repositoryStars from "../../messages/en-US/components.custom.repository-stars.json" with { type: "json" }
import pricingFacts from "../../messages/en-US/pages.landing.pricing.repository-facts.json" with { type: "json" }
import proof from "../../messages/en-US/pages.landing.proof.json" with { type: "json" }
import { MARKETING_SECTION_IDS } from "../../src/data/navigation.constants"
import { APP_GITHUB_URL } from "../../src/presentation/branding"
import { ROUTES } from "../../src/routes"
import { expect, test } from "../fixtures/test"

const NO_BREAK_SPACE = "\u00A0"

const LINKS_WITH_STARS = 2

test("the hero links the open-source page and the free option the repository, with the star count the facts grid shows, from the first HTML", async ({ page }) => {
  const document = await page.request.get(ROUTES.HOME)
  await page.goto(ROUTES.HOME)

  const fact = page.locator("dl > div").filter({ has: page.getByText(proof.facts.stars.label, { exact: true }) })
  const stars = await fact.getByRole("definition").first().textContent()
  expect(stars).toMatch(/^\d[\d,]*$/u)

  const hero = page.locator("#floor").getByRole("link", { name: new RegExp(`^${repositoryStars.openSource} ${String(stars)}\\s`, "u") })
  const free = page
    .locator(`#${MARKETING_SECTION_IDS.PRICING}`)
    .getByRole("link", { name: new RegExp(`^${pricingFacts.free.cta} ${String(stars)}\\s`, "u") })

  await expect(hero).toHaveAttribute("href", ROUTES.OPEN_SOURCE)
  await expect(free).toHaveAttribute("href", APP_GITHUB_URL)
  expect((await document.text()).split(`${String(stars)}${NO_BREAK_SPACE}stars on GitHub`)).toHaveLength(LINKS_WITH_STARS + 1)
})
