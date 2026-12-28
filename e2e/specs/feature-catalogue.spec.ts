import type { Page } from "@playwright/test"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { FEATURE } from "~/src/modules/_core/constants/feature"
import { FEATURE_CATALOGUE } from "~/src/modules/_core/constants/feature-catalogue"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"

import { expect, test } from "~/e2e/fixtures/test"
import { turnOnDataSaver, watchPreloads } from "~/e2e/pages/base-page"
import catalogue from "~/messages/en-US/feature-catalogue.json" with { type: "json" }
import catalogueNavigation from "~/messages/en-US/navigation.catalogue.json" with { type: "json" }
import contentNavigation from "~/messages/en-US/navigation.content.json" with { type: "json" }
import features from "~/messages/en-US/pages.features.json" with { type: "json" }
import section from "~/messages/en-US/pages.landing.features.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const FEATURE_COUNT = FEATURE_CATALOGUE.flatMap(({ features: entries }) => entries).length

const [firstGroup] = FEATURE_CATALOGUE
const [firstFeature] = firstGroup?.features ?? []

test("the header's Features link opens What's in the box, whose link lists every feature on /features, and a feature opens its docs page", async ({
  appPage,
  page,
}) => {
  await appPage.open(ROUTES.HOME)

  await page.getByRole("banner").getByRole("link", { exact: true, name: catalogueNavigation.header.features }).click()

  await expect(page).toHaveURL(`${ROUTES.HOME}#${ELEMENT_IDS.MARKETING_SECTION.FEATURES}`)
  await expect(page.getByRole("heading", { level: 2, name: section.title })).toBeInViewport()

  await page.getByRole("link", { exact: true, name: section.all }).click()

  await expect(page).toHaveURL(ROUTES.FEATURES)
  await expect(page.getByRole("heading", { level: 1, name: features.title })).toBeVisible()
  await expect(page.getByRole("main").getByRole("region").getByRole("listitem").getByRole("heading", { level: 3 })).toHaveCount(
    FEATURE_COUNT,
  )

  await page
    .getByRole("region", { name: catalogue.groups.payments.title })
    .getByRole("link", { exact: true, name: catalogue.groups.payments.features.checkout })
    .click()

  await expect(page).toHaveURL(firstFeature?.docs ?? ROUTES.DOCS.INDEX)
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
})

const FEATURE_DOCS = firstFeature?.docs ?? ROUTES.DOCS.INDEX
const FEATURE_DOCS_CHUNK = new RegExp(
  String.raw`${STATIC_FILES.PATH_PREFIX.BUILD}${FEATURE_DOCS.split("/").at(-1) ?? ""}\.en-US-[\w-]+\.js$`,
  "u",
)
const NAVIGATION_PROGRESS = "[data-navigation-progress]"

const featureLink = (page: Page) =>
  page
    .getByRole("region", { name: catalogue.groups.payments.title })
    .getByRole("link", { exact: true, name: catalogue.groups.payments.features.checkout })

test.describe("a feature's link to its docs page", () => {
  test.beforeEach(async ({ appPage, page }) => {
    await page.addInitScript(turnOnDataSaver)
    await appPage.open(ROUTES.FEATURES)
  })

  test("loads the docs page and its content while the pointer rests on it, before the click", async ({ page }) => {
    const content = page.waitForRequest(FEATURE_DOCS_CHUNK)
    const preloads = await watchPreloads(page)

    expect(await preloads.pagesSinceOpen()).toStrictEqual([])

    await featureLink(page).hover()

    await content
    await expect.poll(preloads.pagesSinceOpen).toStrictEqual([FEATURE_DOCS])
  })

  test("shows the navigation progress at the top of the page while the docs page loads, and removes it once the page is there", async ({
    page,
  }) => {
    const loaded = Promise.withResolvers<void>()
    await page.route(FEATURE_DOCS_CHUNK, async (route) => {
      await loaded.promise
      await route.continue()
    })
    await expect(page.locator(NAVIGATION_PROGRESS)).toHaveCount(0)

    await featureLink(page).click()

    await expect(page.locator(NAVIGATION_PROGRESS)).toBeVisible()
    await expect(page.locator(NAVIGATION_PROGRESS)).toHaveAttribute("aria-hidden", "true")
    await expect(page.locator(`#${ELEMENT_IDS.DOCS_CONTENT} h1`)).toHaveCount(0)

    loaded.resolve()
    await expect(page).toHaveURL(FEATURE_DOCS)
    await expect(page.locator(`#${ELEMENT_IDS.DOCS_CONTENT} h1`)).toBeVisible()
    await expect(page.locator(NAVIGATION_PROGRESS)).toHaveCount(0)
  })
})

const CARD_GROUP = FEATURE.GROUP.ADMIN

test("a card in What's in the box opens its group's section of the features page", async ({ appPage, page }) => {
  await appPage.open(`${ROUTES.HOME}#${ELEMENT_IDS.MARKETING_SECTION.FEATURES}`)

  const { title } = catalogue.groups[CARD_GROUP]
  await page.locator(`#${ELEMENT_IDS.MARKETING_SECTION.FEATURES}`).getByRole("link", { exact: true, name: title }).click()

  await expect(page).toHaveURL(`${ROUTES.FEATURES}#${FEATURE.GROUP_ANCHOR_PREFIX}${CARD_GROUP}`)
  await expect(page.getByRole("heading", { exact: true, level: 2, name: title })).toBeInViewport()
})

test("the footer links the features page and the About page", async ({ appPage, page }) => {
  await appPage.open(ROUTES.FEATURES)
  const footer = page.getByRole("contentinfo")

  await expect(footer.getByRole("link", { exact: true, name: catalogueNavigation.footer.features })).toHaveAttribute(
    "href",
    ROUTES.FEATURES,
  )
  await expect(footer.getByRole("link", { exact: true, name: contentNavigation.footer.about })).toHaveAttribute(
    "href",
    ROUTES.DOCS.PROJECT.ABOUT,
  )
})
