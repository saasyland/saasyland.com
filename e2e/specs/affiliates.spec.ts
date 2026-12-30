import type { BrowserContext } from "@playwright/test"
import { createTranslator } from "use-intl"

import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"
import { textValues } from "~/src/integrations/cloudflare-workers/workers.config"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { formatterFor } from "~/src/integrations/use-intl/i18n.format"

import { CLI } from "~/src/modules/_core/constants/cli"
import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { FEATURE } from "~/src/modules/_core/constants/feature"

import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { expect, test } from "~/e2e/fixtures/test"
import navigation from "~/messages/en-US/navigation.affiliates.json" with { type: "json" }
import affiliates from "~/messages/en-US/pages.legal.affiliates.json" with { type: "json" }
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const REFERRAL_ID = "e2e-referral"
const AFFONSO_HOST = new URL(AFFONSO.PIXEL_URL).hostname
const PORTAL_HOST = new URL(AFFONSO.PORTAL_URL).host

const PROGRAM_EXPECTATIONS = {
  [FEATURE.STATUS.ARRIVING]: { affonsoRequests: [], portalLinks: 0, referrals: [], scripts: 0 },
  [FEATURE.STATUS.AVAILABLE]: { affonsoRequests: [AFFONSO.PIXEL_URL], portalLinks: 1, referrals: [REFERRAL_ID], scripts: 1 },
}

const expected = PROGRAM_EXPECTATIONS[AFFONSO.PROGRAM]

const t = createTranslator({ locale: I18N.DEFAULT_LOCALE, messages: affiliates })
const format = formatterFor(I18N.DEFAULT_LOCALE)

const referrals = async (context: BrowserContext): Promise<string[]> => {
  const cookies = await context.cookies()

  return cookies.filter(({ name }) => name === AFFONSO.REFERRAL_COOKIE).map(({ value }) => value)
}

const isAffonso = (url: URL): boolean => url.hostname === AFFONSO_HOST || url.hostname.endsWith(`.${AFFONSO_HOST}`)

test("loads Affonso's script only on a visit through an affiliate link while the programme is open", async ({ appPage, context, page }) => {
  const variables = e2eZodSchemas.testVariables.parse(textValues(ENVIRONMENT.NAME.TEST))
  const pixel = page.locator(`script[data-affonso="${variables.AFFONSO_PROGRAM_ID}"][data-cookie_duration="${AFFONSO.TERMS.COOKIE_DAYS}"]`)
  const affonsoRequests: string[] = []
  await page.route(isAffonso, async (route) => {
    affonsoRequests.push(route.request().url())
    await route.fulfill({ body: `document.cookie = "${AFFONSO.REFERRAL_COOKIE}=${REFERRAL_ID}; path=/"`, contentType: "text/javascript" })
  })

  await page.goto(ROUTES.BLOG.INDEX)
  await appPage.waitForAppReady()
  await expect(page.locator("script[data-affonso]")).toHaveCount(0)
  expect(affonsoRequests).toStrictEqual([])

  await page.goto(`${ROUTES.BLOG.INDEX}?via=jane`)
  await appPage.waitForAppReady()
  await expect(pixel).toHaveCount(expected.scripts)
  await expect.poll(() => referrals(context)).toStrictEqual(expected.referrals)
  await expect(page.locator("script[data-affonso]")).toHaveCount(expected.scripts)
  expect(affonsoRequests).toStrictEqual(expected.affonsoRequests)
})

test("publishes the affiliate terms and says how to join while the programme is in its current status", async ({ appPage, page }) => {
  const minimumPayout = format.number(AFFONSO.TERMS.MINIMUM_PAYOUT, {
    ...I18N.FORMATS.number.price,
    currency: AFFONSO.TERMS.PAYOUT_CURRENCY,
  })
  const values = {
    ...CLI.GENERATION_VALUES,
    commission: AFFONSO.TERMS.COMMISSION_PERCENT,
    email: CONTACT_EMAIL,
    portal: PORTAL_HOST,
    program: AFFONSO.PROGRAM,
  }

  await page.goto(ROUTES.AFFILIATES)
  await appPage.waitForAppReady()

  await expect(page.getByRole("heading", { level: 1, name: affiliates.title })).toBeVisible()
  await expect(page.getByText(t("description", values))).toBeVisible()
  await expect(page.getByText(t("sections.payouts.body", { holdDays: AFFONSO.TERMS.HOLD_DAYS, minimumPayout }))).toBeVisible()
  await expect(page.getByText(t.markup("sections.join.body", { ...values, link: (chunks) => chunks }))).toBeVisible()
  await expect(page.locator(`a[href="${AFFONSO.PORTAL_URL}"]`)).toHaveCount(expected.portalLinks)
  await expect(page.getByRole("contentinfo").getByRole("link", { name: navigation.footer.affiliates })).toHaveAttribute(
    "href",
    ROUTES.AFFILIATES,
  )
})
