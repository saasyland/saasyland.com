import { screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createTranslator } from "use-intl"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { CLI } from "~/src/modules/_core/constants/cli"
import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { FEATURE } from "~/src/modules/_core/constants/feature"
import { HTTP } from "~/src/modules/_core/constants/http"
import { PRICING } from "~/src/modules/_core/constants/pricing"
import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { SEO } from "~/src/modules/_core/constants/seo"
import { LICENSE_TEST_PRICES } from "~/src/modules/license/__test__/fixtures/polar-product"
import { TEST_REGIONAL_TIER_PRICES, stampTierPrices } from "~/src/modules/license/__test__/fixtures/tier-prices"
import { LICENSE } from "~/src/modules/license/license.constants"

import { writeCookie } from "~/src/lib/browser/write-cookie"
import { localizedUrl } from "~/src/lib/seo/seo"
import { stubMatchMedia } from "~/src/lib/testing/lib/match-media"
import { present } from "~/src/lib/testing/lib/present"

import { factText, renderSection, withFacts } from "~/src/presentation/components/custom/landing-page/__test__/fixtures/marketing-section"
import { CompareSection } from "~/src/presentation/components/custom/landing-page/compare-section"
import { GateSection } from "~/src/presentation/components/custom/landing-page/gate-section"
import { HeroSection } from "~/src/presentation/components/custom/landing-page/hero-section"
import { PricingSection } from "~/src/presentation/components/custom/landing-page/pricing-section"
import { RallySection } from "~/src/presentation/components/custom/landing-page/rally-section"

import pricing from "~/messages/en-US/components.custom.pricing.json"
import english from "~/messages/en-US/pages.landing.json"
import pricingLicense from "~/messages/en-US/pages.landing.pricing.license.json"
import pricingFacts from "~/messages/en-US/pages.landing.pricing.repository-facts.json"
import { APP_GITHUB_URL, APP_NAME, APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const page = vi.hoisted((): { locale?: I18n["locale"] } => ({}))

vi.mock(import("~/src/integrations/use-intl/i18n.locale"), async (importOriginal) => ({
  ...(await importOriginal()),
  getCurrentLocale: () => page.locale ?? I18N.DEFAULT_LOCALE,
}))

const NO_BREAK_SPACE = "\u00A0"

const REGIONAL_OFFER = createTranslator({ locale: I18N.DEFAULT_LOCALE, messages: pricing }).markup("regional.offer", {
  percent: () => "30%",
  region: () => "Poland",
})

const slotTexts = ({ attribute, container }: { readonly attribute: string; readonly container: Element }): string[] =>
  [...container.querySelectorAll(`[${attribute}]`)].map(({ textContent }) => textContent)

beforeEach(() => {
  stubMatchMedia(() => true)
})

describe("regional pricing", () => {
  it("shows the comparison and closing prices from the page's Polar prices, with nothing regional at the regular price", () => {
    stampTierPrices()
    const { container } = renderSection({
      ui: (
        <>
          <CompareSection />
          <GateSection />
        </>
      ),
    })

    const comparison = screen.getByText("once, with no subscription or per-user fees", { exact: false })

    expect(comparison.textContent).toBe(`${english.compare.columns.saasyland} $249 once, with no subscription or per-user fees`)
    expect(container.querySelector(`#gate [${LICENSE.TIER_PRICE_SLOT.PRICE}]`)?.closest("p")).toHaveTextContent(
      `$249 ${english.gate.terms}`,
    )
    expect(slotTexts({ attribute: LICENSE.TIER_PRICE_SLOT.REGIONAL_PRICE, container })).toStrictEqual(["", ""])
    expect(container.querySelector("s")).toBeNull()
  })

  it("anchors the price under the hero's buttons, with the refund period, and keeps one destination per call-to-action label", () => {
    stampTierPrices()
    renderSection({
      ui: (
        <>
          <HeroSection />
          <RallySection />
        </>
      ),
    })

    const line = screen.getByText((_, element) => present(element).textContent.startsWith("From $249"), { selector: "p" })

    expect(
      line.textContent.endsWith(
        ` once${NO_BREAK_SPACE}· lifetime updates${NO_BREAK_SPACE}· full refund within ${REFUND_TERMS.WITHDRAWAL_DAYS}${NO_BREAK_SPACE}days before first use`,
      ),
    ).toBe(true)
    expect(line.querySelector(`.pv-regular [${LICENSE.TIER_PRICE_SLOT.PRICE}]`)).toHaveTextContent("$249")
    expect(screen.getByRole("link", { name: english.hero.ctaPrimary })).toHaveAttribute(
      "href",
      `${ROUTES.HOME}#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`,
    )
    expect(screen.getByRole("link", { name: english.rally.ctaPrimary })).toHaveAttribute(
      "href",
      `${ROUTES.HOME}#${ELEMENT_IDS.MARKETING_SECTION.CLI}`,
    )
    expect(english.rally.ctaPrimary).not.toBe(english.hero.ctaPrimary)
    expect(
      screen.getByText(`${CLI.PACKAGE_MANAGER.BUN.exec} ${CLI.RELEASE.SPEC} ${CLI.COMMAND.INIT} ${CLI.SCAFFOLD.DIR}`, {
        selector: ".truncate",
      }),
    ).toBeVisible()
    expect(
      screen.queryByText(`${CLI.PACKAGE_MANAGER.NPM.exec} ${CLI.RELEASE.SPEC} ${CLI.COMMAND.INIT} ${CLI.SCAFFOLD.DIR}`, {
        selector: "p code",
      }),
    ).not.toBeInTheDocument()
  })

  it("says under the tiers who sells, how tax works, when the refund ends and that the CLI is in beta", () => {
    renderSection({ ui: <PricingSection /> })

    const t = createTranslator({ locale: I18N.SUPPORTED_LOCALE.EN_US, messages: pricing.trust })
    for (const item of PRICING.TRUST_ITEMS) {
      const text = t.markup(item, { days: REFUND_TERMS.WITHDRAWAL_DAYS, refunds: (chunks: string) => chunks })

      expect(screen.getByText((_, element) => element?.textContent === text, { selector: "span" })).toBeVisible()
    }

    expect(screen.getByRole("link", { name: "Refund Policy" })).toHaveAttribute("href", ROUTES.REFUNDS)
    expect(screen.getAllByText(pricing.recommended)).toHaveLength(1)
    expect(screen.queryByText("Most popular")).toBeNull()
  })

  it("gives a buyer in a regional pricing country the regional price beside a regional pricing label, and strikes nothing through", () => {
    stampTierPrices(TEST_REGIONAL_TIER_PRICES)
    const { container } = renderSection({ ui: <PricingSection /> })

    expect(slotTexts({ attribute: LICENSE.TIER_PRICE_SLOT.REGIONAL_PRICE, container })).toStrictEqual(["$174", "$279", "$629", "$174"])
    expect(slotTexts({ attribute: LICENSE.TIER_PRICE_SLOT.PRICE, container })).toStrictEqual(["$249", "$399", "$899", "$249"])
    expect(
      container.querySelectorAll(`.pv-regional.basis-full[${LICENSE.TIER_PRICE_SLOT.REGIONAL_TEXT}="${pricing.regional.label}"]`),
    ).toHaveLength(3)
    expect(screen.getAllByText(pricing.regional.label)).toHaveLength(3)
    expect(container.querySelector("s")).toBeNull()
    expect(screen.getByRole("checkbox").closest("label")).toHaveTextContent(REGIONAL_OFFER)
    expect(slotTexts({ attribute: LICENSE.TIER_PRICE_SLOT.HOURS, container })).toStrictEqual(["2 hours"])
  })

  it("keeps every regional text out of the page for a buyer at the regular price, so the Worker writes it only for a regional buyer", () => {
    stampTierPrices()
    const { container } = renderSection({ ui: <PricingSection /> })
    const offer = screen.getByRole("checkbox").closest("label")

    expect(offer).toHaveTextContent(/^$/u)
    expect(new Set(slotTexts({ attribute: LICENSE.TIER_PRICE_SLOT.REGIONAL_TEXT, container }))).toStrictEqual(new Set([""]))
    expect(container.querySelectorAll(`[${LICENSE.TIER_PRICE_SLOT.REGIONAL_TEXT}="${pricing.regional.label}"]`)).toHaveLength(3)
    expect(screen.queryByText(pricing.regional.label)).toBeNull()
  })

  it("applies regional pricing by default and remembers when the buyer turns it off", async () => {
    const user = userEvent.setup({ delay: null })
    renderSection({ ui: <PricingSection /> })
    const offer = screen.getByRole("checkbox")

    expect(offer).toBeChecked()

    await user.click(offer)

    expect(offer).not.toBeChecked()
    expect(document.cookie).toContain("regional_pricing=off")

    await user.click(offer)

    expect(document.cookie).not.toContain("regional_pricing=off")
  })

  it("starts unchecked for a buyer who already turned regional pricing off", () => {
    writeCookie({ name: LICENSE.PPP.COOKIE, value: LICENSE.PPP.DECLINED })
    renderSection({ ui: <PricingSection /> })

    expect(screen.getByRole("checkbox")).not.toBeChecked()
  })
})

describe("tier structured data", () => {
  afterEach(() => {
    page.locale = I18N.DEFAULT_LOCALE
  })

  it("leaves the price of each offer to the Worker on a page without prices", () => {
    const { container } = renderSection({ ui: <PricingSection /> })
    const script = container.querySelector(`script[${LICENSE.TIER_PRICE_SLOT.OFFERS}]`)

    expect(script?.textContent).toContain('"@type":"Offer"')
    expect(script?.textContent).not.toContain('"price"')
  })

  it("describes each tier to search engines as a new product whose offer has its price in the currency the page shows, sold by the organisation that states the refund window of the refunds page once and names it from every offer, and the kit as a developer application offered at those prices", () => {
    stampTierPrices()
    const { container } = renderSection({ ui: <PricingSection /> })
    const script = container.querySelector(`script[type="${HTTP.CONTENT_TYPE.LD_JSON}"]`)
    const translate = createTranslator({ locale: I18N.SUPPORTED_LOCALE.EN_US, messages: pricing })
    const home = `${APP_URL}${ROUTES.HOME}`
    const returnPolicy = `${home}#return-policy`

    expect(JSON.parse(present(script?.textContent))).toStrictEqual({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@id": SEO.NODE_ID.ORGANIZATION,
          "@type": "Organization",
          hasMerchantReturnPolicy: {
            "@id": returnPolicy,
            "@type": "MerchantReturnPolicy",
            itemCondition: SEO.SCHEMA.ITEM_CONDITION.NEW,
            merchantReturnDays: REFUND_TERMS.WITHDRAWAL_DAYS,
            merchantReturnLink: `${APP_URL}${ROUTES.REFUNDS}`,
            refundType: SEO.SCHEMA.RETURN_POLICY.FULL_REFUND,
            returnFees: SEO.SCHEMA.RETURN_POLICY.FREE_RETURN,
            returnPolicyCategory: SEO.SCHEMA.RETURN_POLICY.FINITE_RETURN_WINDOW,
          },
          name: APP_NAME,
          url: APP_URL,
        },
        ...LICENSE.TIERS.map((tier) => ({
          "@id": `${home}#${tier}`,
          "@type": "Product",
          brand: { "@type": "Brand", name: APP_NAME },
          description: translate(`tiers.${tier}.tagline`, CLI.GENERATION_VALUES),
          image: `${APP_URL}${SEO.SOCIAL_IMAGE.SITE_PATH}`,
          name: `${APP_NAME} ${pricing.tiers[tier].name}`,
          offers: {
            "@type": "Offer",
            availability: SEO.SCHEMA.AVAILABILITY.IN_STOCK,
            hasMerchantReturnPolicy: { "@id": returnPolicy },
            itemCondition: SEO.SCHEMA.ITEM_CONDITION.NEW,
            price: LICENSE_TEST_PRICES[tier],
            priceCurrency: DEFAULT_CURRENCY.CODE,
            seller: { "@id": SEO.NODE_ID.ORGANIZATION },
            url: `${home}#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`,
          },
          sku: tier,
        })),
        {
          "@id": `${home}#application`,
          "@type": "SoftwareApplication",
          applicationCategory: SEO.SCHEMA.APPLICATION_CATEGORY.DEVELOPER,
          image: `${APP_URL}${SEO.SOCIAL_IMAGE.SITE_PATH}`,
          name: APP_NAME,
          offers: LICENSE.TIERS.map((tier) => ({
            "@type": "Offer",
            hasMerchantReturnPolicy: { "@id": returnPolicy },
            name: pricing.tiers[tier].name,
            price: LICENSE_TEST_PRICES[tier],
            priceCurrency: DEFAULT_CURRENCY.CODE,
            sku: tier,
            url: `${home}#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`,
          })),
          publisher: { "@id": SEO.NODE_ID.ORGANIZATION },
          url: home,
        },
      ],
    })
  })

  it("names the return policy of a localized home page after that page, links it to the refunds page of the same locale and names it from every offer", () => {
    const locale: I18n["locale"] = I18N.SUPPORTED_LOCALE.DE_DE
    const returnPolicy = `${localizedUrl({ baseUrl: APP_URL, locale, pathname: ROUTES.HOME })}#return-policy`
    const reference = { hasMerchantReturnPolicy: { "@id": returnPolicy } }
    page.locale = locale
    const { container } = renderSection({ locale, ui: <PricingSection /> })
    const script = container.querySelector(`script[type="${HTTP.CONTENT_TYPE.LD_JSON}"]`)

    expect(JSON.parse(present(script?.textContent))).toMatchObject({
      "@graph": [
        {
          hasMerchantReturnPolicy: {
            "@id": returnPolicy,
            merchantReturnLink: localizedUrl({ baseUrl: APP_URL, locale, pathname: ROUTES.REFUNDS }),
          },
        },
        ...LICENSE.TIERS.map(() => ({ offers: reference })),
        { offers: LICENSE.TIERS.map(() => reference) },
      ],
    })
  })
})

describe("machine limits", () => {
  it("shows on each tier card how many machines its key runs on at a time, from LICENSE.ACTIVATION_LIMITS", () => {
    renderSection({ ui: <PricingSection /> })
    const translate = createTranslator({ locale: I18N.SUPPORTED_LOCALE.EN_US, messages: pricing })
    for (const tier of LICENSE.TIERS) {
      const card = present(screen.getByRole("heading", { name: pricing.tiers[tier].name }).parentElement)

      const machines = matchedText(translate("machines", { limit: LICENSE.ACTIVATION_LIMITS[tier] }))

      expect(within(card).getByText(machines)).toBeVisible()
    }
  })

  it("lists each tier's features under what is available now and, when it has any, what is arriving, as PRICING.TIER_FEATURES declares", () => {
    renderSection({ ui: <PricingSection /> })
    const translate = createTranslator({ locale: I18N.SUPPORTED_LOCALE.EN_US, messages: pricing })
    for (const tier of LICENSE.TIERS) {
      const card = present(screen.getByRole("heading", { name: pricing.tiers[tier].name }).parentElement)

      const declared: readonly { readonly id: string; readonly status: string }[] = PRICING.TIER_FEATURES[tier]
      const texts: Readonly<Record<string, string>> = pricing.tiers[tier].features
      const listed = (status: string): string[] =>
        declared.filter((feature) => feature.status === status).map(({ id }) => withFacts(present(texts[id])))
      const expected = {
        [FEATURE.STATUS.ARRIVING]: listed(FEATURE.STATUS.ARRIVING),
        [FEATURE.STATUS.AVAILABLE]: [
          ...listed(FEATURE.STATUS.AVAILABLE),
          translate("machines", { limit: LICENSE.ACTIVATION_LIMITS[tier] }),
        ],
      }
      for (const status of FEATURE.STATUSES.filter((listedStatus) => expected[listedStatus].some(Boolean))) {
        const list = within(card).getByRole("list", { name: pricing.status[status] })

        expect(
          within(list)
            .getAllByRole("listitem")
            .map((item) => item.textContent),
        ).toStrictEqual(expected[status])
      }

      expect(within(card).queryAllByRole("list")).toHaveLength(FEATURE.STATUSES.filter((status) => expected[status].some(Boolean)).length)
    }
  })
})

describe("tier purchase links", () => {
  it("sends each tier to sign-up with a return path that keeps the chosen tier, and marks only the featured tier", () => {
    renderSection({ ui: <PricingSection /> })
    for (const [id, tier] of Object.entries(pricing.tiers)) {
      expect(screen.getByRole("heading", { name: tier.name })).toBeVisible()

      const returnPath = `${ROUTES.APP.INDEX}?tier=${id}`
      for (const link of screen.getAllByRole("link", { name: tier.cta })) {
        expect(link).toHaveAttribute("href", `${ROUTES.AUTH.SIGN_UP}?redirect=${encodeURIComponent(returnPath)}`)
      }

      const items = screen.getAllByRole("listitem").map((item) => matchedText(item.textContent))
      for (const feature of Object.values(tier.features)) {
        expect(items).toContain(factText(feature))
      }
    }

    expect(screen.getAllByText(pricing.recommended)).toHaveLength(1)
    expect(screen.getByRole("link", { name: pricingLicense.product })).toHaveAttribute("href", ROUTES.TANSTACK_START)
    expect(screen.getByRole("link", { name: pricingLicense.consulting.cta })).toHaveAttribute(
      "href",
      "mailto:hello@saasyland.com?subject=Architecture%20call",
    )
    expect(screen.getByText(pricingLicense.consulting.period).previousElementSibling).toHaveTextContent(
      new Intl.NumberFormat(I18N.SUPPORTED_LOCALE.EN_US, I18N.FORMATS.number.price).format(PRICING.CONSULTING_HOURLY_RATE),
    )
  })

  it("offers the free MIT source and consulting under other options, and the Agency licence only as a tier", () => {
    renderSection({ ui: <PricingSection /> })

    const others = present(screen.getByRole("heading", { name: english.pricing.otherOptions }).parentElement)

    expect(within(others).getAllByRole("listitem")).toHaveLength(2)
    expect(within(others).getByRole("heading", { name: pricingFacts.free.title })).toBeVisible()
    expect(within(others).getByText(factText(pricingFacts.free.body))).toBeVisible()
    expect(within(others).getByRole("link", { name: pricingFacts.free.cta })).toHaveAttribute("href", APP_GITHUB_URL)
    expect(within(others).getByText(pricingFacts.free.period).previousElementSibling).toHaveTextContent(
      new Intl.NumberFormat(I18N.SUPPORTED_LOCALE.EN_US, I18N.FORMATS.number.price).format(0),
    )
    expect(within(others).getByRole("heading", { name: pricingLicense.consulting.title })).toBeVisible()
    expect(within(others).queryByRole("link", { name: pricing.tiers.agency.cta })).not.toBeInTheDocument()
    expect(screen.getAllByRole("link", { name: pricing.tiers.agency.cta })).toHaveLength(1)
    expect(screen.getByText(pricing.tiers.agency.whoFor)).toBeVisible()
  })
})
