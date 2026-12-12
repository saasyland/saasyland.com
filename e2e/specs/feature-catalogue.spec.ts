import catalogue from "../../messages/en-US/feature-catalogue.json" with { type: "json" }
import catalogueNavigation from "../../messages/en-US/navigation.catalogue.json" with { type: "json" }
import contentNavigation from "../../messages/en-US/navigation.content.json" with { type: "json" }
import features from "../../messages/en-US/pages.features.json" with { type: "json" }
import section from "../../messages/en-US/pages.landing.features.json" with { type: "json" }
import { FEATURE_CATALOGUE, FEATURE_GROUP, FEATURE_GROUP_ANCHOR_PREFIX } from "../../src/data/feature-catalogue"
import { MARKETING_SECTION_IDS } from "../../src/data/navigation.constants"
import { ROUTES } from "../../src/routes"
import { expect, test } from "../fixtures/test"
import { APP_NAVIGATION_WAIT_UNTIL } from "../pages/base-page"

const FEATURE_COUNT = FEATURE_CATALOGUE.flatMap(({ features: entries }) => entries).length

const [firstGroup] = FEATURE_CATALOGUE
const [firstFeature] = firstGroup?.features ?? []

test("the header's Features link opens What's in the box, whose link lists every feature on /features, and a feature opens its docs page", async ({
  appPage,
  page,
}) => {
  await page.goto(ROUTES.HOME, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()

  await page.getByRole("banner").getByRole("link", { exact: true, name: catalogueNavigation.header.features }).click()

  await expect(page).toHaveURL(`${ROUTES.HOME}#${MARKETING_SECTION_IDS.FEATURES}`)
  await expect(page.getByRole("heading", { level: 2, name: section.title })).toBeInViewport()

  await page.getByRole("link", { exact: true, name: section.all }).click()

  await expect(page).toHaveURL(ROUTES.FEATURES)
  await expect(page.getByRole("heading", { level: 1, name: features.title })).toBeVisible()
  await expect(page.getByRole("main").getByRole("region").getByRole("listitem").getByRole("heading", { level: 3 })).toHaveCount(FEATURE_COUNT)

  await page
    .getByRole("region", { name: catalogue.groups.payments.title })
    .getByRole("link", { exact: true, name: catalogue.groups.payments.features.checkout })
    .click()

  await expect(page).toHaveURL(firstFeature?.docs ?? ROUTES.DOCS.INDEX)
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
})

const CARD_GROUP = FEATURE_GROUP.ADMIN

test("a card in What's in the box opens its group's section of the features page", async ({ appPage, page }) => {
  await page.goto(`${ROUTES.HOME}#${MARKETING_SECTION_IDS.FEATURES}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()

  const title = catalogue.groups[CARD_GROUP].title
  await page.locator(`#${MARKETING_SECTION_IDS.FEATURES}`).getByRole("link", { exact: true, name: title }).click()

  await expect(page).toHaveURL(`${ROUTES.FEATURES}#${FEATURE_GROUP_ANCHOR_PREFIX}${CARD_GROUP}`)
  await expect(page.getByRole("heading", { exact: true, level: 2, name: title })).toBeInViewport()
})

test("the footer links the features page and the About page", async ({ appPage, page }) => {
  await page.goto(ROUTES.FEATURES, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  const footer = page.getByRole("contentinfo")

  await expect(footer.getByRole("link", { exact: true, name: catalogueNavigation.footer.features })).toHaveAttribute("href", ROUTES.FEATURES)
  await expect(footer.getByRole("link", { exact: true, name: contentNavigation.footer.about })).toHaveAttribute("href", ROUTES.DOCS.PROJECT.ABOUT)
})
