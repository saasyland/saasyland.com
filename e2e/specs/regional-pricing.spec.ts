import * as zod from "zod"

import { CURRENCY_FORMAT } from "../../src/modules/_core/constants/pricing"
import { LICENSE_TEST_PRICES } from "../../src/modules/license/__test__/fixtures/polar-product"
import { LICENSE_TIERS } from "../../src/modules/license/license.constants"
import { ROUTES } from "../../src/routes"
import { expect, test } from "../fixtures/test"

const STRUCTURED_DATA = /<script type="application\/ld\+json"[^>]*>(?<json>[^<]+)<\/script>/gu

const REGIONAL_HEADERS = { "cf-ipcountry": "PL" }

const OFFER = "Buying from Poland? Activate 30% off with regional pricing."

const graphSchema = zod.object({ "@graph": zod.array(zod.unknown()) })

const productSchema = zod.object({ "@type": zod.literal("Product"), offers: zod.object({ price: zod.number(), priceCurrency: zod.string() }) })

test.use({ extraHTTPHeaders: REGIONAL_HEADERS })

test("the landing page describes each tier as a product at its regular price from Polar in the currency the page shows", async ({
  request,
}) => {
  const html = await (await request.get(ROUTES.HOME)).text()
  const products = Array.from(html.matchAll(STRUCTURED_DATA), ({ groups }) => graphSchema.safeParse(JSON.parse(groups?.["json"] ?? "")))
    .flatMap(({ data }) => data?.["@graph"] ?? [])
    .flatMap((node) => productSchema.safeParse(node).data ?? [])

  expect(products.map(({ offers }) => [offers.price, offers.priceCurrency])).toStrictEqual(
    LICENSE_TIERS.map((tier) => [LICENSE_TEST_PRICES[tier], CURRENCY_FORMAT.currency]),
  )
})

test("shows the regional price beside a regional pricing label, strikes nothing through and remembers a decline", async ({
  appPage,
  page,
}) => {
  await page.goto(ROUTES.HOME)
  await appPage.waitForAppReady()
  const core = page.locator("#pricing p:has(.pv-regional)").first()
  const offer = page.getByRole("checkbox", { name: OFFER })

  await expect(core).toMatchAriaSnapshot("- paragraph: $174 one-time Regional pricing")
  await expect(page.locator("#pricing s")).toHaveCount(0)
  await expect(offer).toBeChecked()

  await page.locator("label").filter({ has: offer }).click()
  await expect(offer).not.toBeChecked()
  await expect(core).toMatchAriaSnapshot("- paragraph: $249 one-time")

  await page.reload()
  await expect(offer).not.toBeChecked()
  await expect(core).toMatchAriaSnapshot("- paragraph: $249 one-time")
})

test("writes the regional price, its label and the offer into the page as text before any script runs", async ({ browser }) => {
  const context = await browser.newContext({ extraHTTPHeaders: REGIONAL_HEADERS, javaScriptEnabled: false })
  const page = await context.newPage()

  await page.goto(ROUTES.HOME)

  await expect(page.locator("#pricing p:has(.pv-regional)").first()).toMatchAriaSnapshot("- paragraph: $174 one-time Regional pricing")
  await expect(page.locator("#pricing label").filter({ hasText: OFFER })).toBeVisible()
  await context.close()
})

test("keeps regional pricing on a client-side visit to the landing page", async ({ appPage, page }) => {
  await page.goto(ROUTES.DOCS.INDEX)
  await appPage.waitForAppReady()
  await page.locator('a[href="/"]:visible').first().click()

  await expect(page.locator("#pricing p:has(.pv-regional)").first()).toMatchAriaSnapshot("- paragraph: $174 one-time Regional pricing")
  await expect(page.getByRole("checkbox", { name: OFFER })).toBeChecked()
})

test("anchors the regional price under the hero and says under the tiers who sells, how tax works, the refund and the beta", async ({
  landingPage,
  page,
}) => {
  await landingPage.goto()

  await expect(page.getByText("lifetime updates · full refund within 14 days before first use", { exact: false })).toBeVisible()
  await expect(page.locator("#floor p:has(.pv-regional) .pv-regional:visible").first()).toHaveText("$174")
  const pricing = page.locator("#pricing")
  await expect(pricing.getByText("Recommended", { exact: true })).toBeVisible()
  await expect(pricing.getByText(/^Polar is the Merchant of Record/u)).toBeVisible()
  await expect(pricing.getByText(/^Prices in US dollars\. VAT is included in the EU/u)).toBeVisible()
  await expect(pricing.getByText(/^Full refund within 14\sdays, before you generate a project or open a paid lesson/u)).toBeVisible()
  await expect(pricing.getByText(/^The CLI is in beta/u)).toBeVisible()
  await expect(pricing.getByRole("link", { name: "Refund Policy" })).toHaveAttribute("href", "/refunds")
})
