import type { Locator } from "@playwright/test"

import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"

import { expect, test } from "~/e2e/fixtures/test"
import { BasePage } from "~/e2e/pages/base-page"
import common from "~/messages/en-US/common.json" with { type: "json" }
import landing from "~/messages/en-US/pages.landing.json" with { type: "json" }
import confirm from "~/messages/en-US/pages.newsletter.confirm.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const CONTENT_PAGES = [
  ROUTES.BLOG.INDEX,
  ROUTES.COURSES.INDEX,
  ROUTES.NEWSLETTER.CONFIRM,
  ROUTES.NEWSLETTER.UNSUBSCRIBE,
  ROUTES.PRIVACY,
  ROUTES.TERMS,
  ROUTES.REFUNDS,
  ROUTES.LICENCE,
  ROUTES.AFFILIATES,
  ROUTES.TANSTACK_START,
  ROUTES.OPEN_SOURCE,
  "/this-page-does-not-exist",
]

const TOKEN = "a".repeat(NEWSLETTER_SUBSCRIBER.TOKEN_LENGTH)

const typeAndPlace = (heading: Locator) =>
  heading.evaluate((element) => {
    const { fontFamily, fontSize, fontWeight, letterSpacing, lineHeight } = getComputedStyle(element)
    const { left, top } = element.getBoundingClientRect()

    return { fontFamily, fontSize, fontWeight, left: Math.round(left), letterSpacing, lineHeight, top: Math.round(top + window.scrollY) }
  })

const buttonShape = (button: Locator) =>
  button.evaluate((element) => {
    const { borderRadius, fontSize, fontWeight, paddingLeft, paddingRight } = getComputedStyle(element)

    return { borderRadius, fontSize, fontWeight, height: Math.round(element.getBoundingClientRect().height), paddingLeft, paddingRight }
  })

test("every content page sets its title in the same type at the same place", async ({ page }) => {
  const titles = new Map<string, Awaited<ReturnType<typeof typeAndPlace>>>()
  for (const path of CONTENT_PAGES) {
    await new BasePage(page).open(path)
    titles.set(path, await typeAndPlace(page.getByRole("heading", { level: 1 })))
  }

  const [first] = titles.values()
  for (const [path, title] of titles) {
    expect(title, path).toStrictEqual(first)
  }
})

test("the primary call to action has one size on the landing page, the not-found page and the newsletter pages", async ({ page }) => {
  await new BasePage(page).open(ROUTES.HOME)
  const landingButton = await buttonShape(page.getByRole("main").getByRole("link", { exact: true, name: landing.hero.ctaPrimary }).first())

  await new BasePage(page).open("/this-page-does-not-exist")
  const notFoundButton = await buttonShape(page.getByRole("main").getByRole("link", { exact: true, name: common.backHome }))

  await new BasePage(page).open(`${ROUTES.NEWSLETTER.CONFIRM}?token=${TOKEN}`)
  const newsletterButton = await buttonShape(page.getByRole("button", { exact: true, name: confirm.prompt.action }))

  expect(notFoundButton).toStrictEqual(landingButton)
  expect(newsletterButton).toStrictEqual(landingButton)
})

test("the spent newsletter link offers the same way home as the not-found page", async ({ page }) => {
  await new BasePage(page).open(ROUTES.NEWSLETTER.CONFIRM)

  await expect(page.getByRole("heading", { exact: true, level: 1, name: confirm.expired.title })).toBeVisible()
  await expect(page.getByRole("main").getByRole("link", { exact: true, name: common.backHome })).toHaveAttribute("href", ROUTES.HOME)
})
