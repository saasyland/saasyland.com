import type { ReactElement } from "react"

import { CHOICE } from "@saasyland/stack"
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider, createTranslator } from "use-intl"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderWithRouter } from "~/src/platform/testing/lib/render"

import { MotionProvider } from "~/src/providers/motion-provider"

import { getNavigationLabel, getTestMessages, matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"
import { CURRENCY_FORMAT } from "~/src/modules/_core/constants/pricing"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import {
  ORGANIZATION_ID,
  SCHEMA_APPLICATION_CATEGORY,
  SCHEMA_AVAILABILITY,
  SCHEMA_ITEM_CONDITION,
  SCHEMA_RETURN_POLICY,
  SOCIAL_IMAGE,
} from "~/src/modules/_core/constants/seo"
import { LICENSE_TEST_PRICES } from "~/src/modules/license/__test__/fixtures/polar-product"
import { TEST_REGIONAL_TIER_PRICES, stampTierPrices } from "~/src/modules/license/__test__/fixtures/tier-prices"
import { LICENSE_ACTIVATION_LIMITS, LICENSE_TIERS } from "~/src/modules/license/license.constants"
import { TIER_PRICE_SLOT } from "~/src/modules/license/license.pricing"

import {
  CLI_GENERATION_VALUES,
  CLI_INIT_COMMAND,
  CLI_TEMPLATE_SUPPORT,
  PACKAGE_MANAGER,
  SCAFFOLD_DIR,
  SCAFFOLD_TARGET,
} from "~/src/data/cli"
import { PRICING_TRUST_ITEMS, TIER_FEATURES, TIER_SUPPORT_VALUES } from "~/src/data/license"
import {
  ANGULARPROJECTS_FACTS,
  ANGULARPROJECTS_URL,
  AUTH_COST_PER_USER,
  BILLING_GENERATION,
  CONSULTING_HOURLY_RATE,
  COURSE_PLATFORM_VALUES,
  FIRST_REVENUE_MILESTONE,
  PRODUCT_CASES,
  PRODUCT_CASE_STATUS,
  REACTPROJECTS_FACTS,
  REACTPROJECTS_URL,
} from "~/src/data/marketing"
import { ADMIN_NAVIGATION } from "~/src/data/navigation"
import { FEATURE_STATUS, FEATURE_STATUSES, MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"
import { REFUND_TERMS } from "~/src/data/refunds"

import { localizedUrl } from "~/src/lib/seo"

import { CasesSection } from "~/src/presentation/components/custom/landing-page/sections/cases-section"
import { CliSection } from "~/src/presentation/components/custom/landing-page/sections/cli-section"
import { CompareSection } from "~/src/presentation/components/custom/landing-page/sections/compare-section"
import { FaqSection } from "~/src/presentation/components/custom/landing-page/sections/faq-section"
import { GateSection } from "~/src/presentation/components/custom/landing-page/sections/gate-section"
import { HeroSection } from "~/src/presentation/components/custom/landing-page/sections/hero-section"
import { LineSection } from "~/src/presentation/components/custom/landing-page/sections/line-section"
import { ManifestoSection } from "~/src/presentation/components/custom/landing-page/sections/manifesto-section"
import { PricingSection } from "~/src/presentation/components/custom/landing-page/sections/pricing-section"
import { QualitySection } from "~/src/presentation/components/custom/landing-page/sections/quality-section"
import { RallySection } from "~/src/presentation/components/custom/landing-page/sections/rally-section"
import { RecordSection } from "~/src/presentation/components/custom/landing-page/sections/record-section"
import { StackSection } from "~/src/presentation/components/custom/landing-page/sections/stack-section"
import { StudioSection } from "~/src/presentation/components/custom/landing-page/sections/studio-section"
import { ProductFaqItems } from "~/src/presentation/components/custom/product-pages/product-faq-items"

import pricing from "~/messages/en-US/components.custom.pricing.json"
import faqLicense from "~/messages/en-US/pages.landing.faq.license.json"
import faqFacts from "~/messages/en-US/pages.landing.faq.repository-facts.json"
import gateContent from "~/messages/en-US/pages.landing.gate.content.json"
import english from "~/messages/en-US/pages.landing.json"
import lineFacts from "~/messages/en-US/pages.landing.line.repository-facts.json"
import pricingLicense from "~/messages/en-US/pages.landing.pricing.license.json"
import pricingFacts from "~/messages/en-US/pages.landing.pricing.repository-facts.json"
import qualityContent from "~/messages/en-US/pages.landing.quality.content.json"
import recordFacts from "~/messages/en-US/pages.landing.record.repository-facts.json"
import masterclass from "~/messages/en-US/pages.landing.studio.masterclass.json"
import stackMessages from "~/messages/en-US/stack.json"
import { APP_GITHUB_URL, APP_NAME, APP_URL, CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const page = vi.hoisted(() => ({ locale: "en-US" }))

vi.mock(import("~/src/integrations/use-intl/i18n.utils"), async (importOriginal) => ({
  ...(await importOriginal()),
  getCurrentLocale: () => I18N.SUPPORTED_LOCALES.find((locale) => locale === page.locale) ?? I18N.DEFAULT_LOCALE,
}))

const NO_BREAK_SPACE = "\u00A0"

const GENERATED_STACK = [CHOICE.FRAMEWORK, CHOICE.LIBRARY, CHOICE.DEPLOYMENT] as const

const ADMIN_SECTION_NAMES = new Intl.ListFormat(I18N.DEFAULT_LOCALE).format(
  ADMIN_NAVIGATION.flatMap(({ items }) => items).map((entry) => getNavigationLabel(I18N.DEFAULT_LOCALE)(entry)),
)

const FAQ_QUESTIONS = new Map(Object.entries(faqFacts.items).map(([id, { question }]) => [id, question]))

const withoutMarkup = (message: string): string =>
  createTranslator({ locale: "en-US", messages: { message } }).markup("message", { accent: (chunks) => chunks })

const withFacts = (message: string): string =>
  createTranslator({ locale: "en-US", messages: { message } }).markup("message", {
    ...REPOSITORY_FACTS,
    ...COURSE_PLATFORM_VALUES,
    ...CLI_GENERATION_VALUES,
    ...TIER_SUPPORT_VALUES,
    authCost: new Intl.NumberFormat(I18N.DEFAULT_LOCALE, CURRENCY_FORMAT).format(AUTH_COST_PER_USER),
    billing: BILLING_GENERATION,
    code: (chunks) => chunks,
    command: () => CLI_INIT_COMMAND,
    days: REFUND_TERMS.WITHDRAWAL_DAYS,
    firstRevenue: new Intl.NumberFormat(I18N.DEFAULT_LOCALE, CURRENCY_FORMAT).format(FIRST_REVENUE_MILESTONE),
    sections: ADMIN_SECTION_NAMES,
  })

const factText = (message: string): string => matchedText(withFacts(message))

const REGIONAL_OFFER = createTranslator({ locale: I18N.DEFAULT_LOCALE, messages: pricing }).markup("regional.offer", {
  percent: () => "30%",
  region: () => "Poland",
})

const slotTexts = ({ attribute, container }: { readonly attribute: string; readonly container: Element }): string[] =>
  [...container.querySelectorAll(`[${attribute}]`)].map(({ textContent }) => textContent)

const EVIDENCE_CODE: readonly string[] = [
  REPOSITORY_FACTS.authIntegrationPath,
  REPOSITORY_FACTS.ciWorkflowPath,
  REPOSITORY_FACTS.coverageCommand,
  REPOSITORY_FACTS.coverageSummaryPath,
  REPOSITORY_FACTS.e2eSpecsPath,
  REPOSITORY_FACTS.flowCheckCommand,
  REPOSITORY_FACTS.i18nCheckCommand,
  REPOSITORY_FACTS.messagesPath,
]

const glowOf = (item: Element): Element | null => item.querySelector(":scope > [aria-hidden]")

const SECTION_HREF = `${ROUTES.HOME}#`
const PRICING_HREF = `${SECTION_HREF}${MARKETING_SECTION_IDS.PRICING}`
const CLI_HREF = `${SECTION_HREF}${MARKETING_SECTION_IDS.CLI}`
const FOUNDATION_HREF = `${SECTION_HREF}${MARKETING_SECTION_IDS.FOUNDATION}`

const renderSection = ({ locale = I18N.DEFAULT_LOCALE, ui }: { readonly locale?: SupportedLocale; readonly ui: ReactElement }) =>
  renderWithRouter({
    ui: (
      <IntlProvider locale={locale} messages={getTestMessages(locale)} timeZone="UTC">
        <MotionProvider>{ui}</MotionProvider>
      </IntlProvider>
    ),
  })

beforeEach(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe = vi.fn()
      unobserve = vi.fn()
      disconnect = vi.fn()
    },
  )
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      addEventListener: vi.fn(),
      addListener: vi.fn(),
      matches: true,
      removeEventListener: vi.fn(),
      removeListener: vi.fn(),
    })),
  )
})

afterEach(() => {
  cleanup()
  document.cookie = "regional_pricing=; max-age=0"
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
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
    expect(container.querySelector(`#gate [${TIER_PRICE_SLOT.PRICE}]`)?.closest("p")).toHaveTextContent(`$249 ${english.gate.terms}`)
    expect(slotTexts({ attribute: TIER_PRICE_SLOT.REGIONAL_PRICE, container })).toStrictEqual(["", ""])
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

    const line = screen.getByText((_, element) => element?.tagName === "P" && element.textContent.startsWith("From $249"))
    expect(
      line.textContent.endsWith(
        ` once${NO_BREAK_SPACE}· lifetime updates${NO_BREAK_SPACE}· full refund within ${String(REFUND_TERMS.WITHDRAWAL_DAYS)}${NO_BREAK_SPACE}days before first use`,
      ),
    ).toBe(true)
    expect(line.querySelector(`.pv-regular [${TIER_PRICE_SLOT.PRICE}]`)).toHaveTextContent("$249")
    expect(screen.getByRole("link", { name: english.hero.ctaPrimary })).toHaveAttribute("href", PRICING_HREF)
    expect(screen.getByRole("link", { name: english.rally.ctaPrimary })).toHaveAttribute("href", CLI_HREF)
    expect(english.rally.ctaPrimary).not.toBe(english.hero.ctaPrimary)
    expect(screen.getByText(`${PACKAGE_MANAGER.BUN.exec} ${SCAFFOLD_TARGET}`, { selector: ".truncate" })).toBeVisible()
    expect(screen.queryByText(`${PACKAGE_MANAGER.NPM.exec} ${SCAFFOLD_TARGET}`, { selector: "p code" })).not.toBeInTheDocument()
  })

  it("says under the tiers who sells, how tax works, when the refund ends and that the CLI is in beta", () => {
    renderSection({ ui: <PricingSection /> })

    const t = createTranslator({ locale: "en-US", messages: pricing.trust })
    for (const item of PRICING_TRUST_ITEMS) {
      const text = t.markup(item, { days: REFUND_TERMS.WITHDRAWAL_DAYS, refunds: (chunks: string) => chunks })
      expect(screen.getByText((_, element) => element?.tagName === "SPAN" && element.textContent === text)).toBeVisible()
    }

    expect(screen.getByRole("link", { name: "Refund Policy" })).toHaveAttribute("href", ROUTES.REFUNDS)
    expect(screen.getAllByText(pricing.recommended)).toHaveLength(1)
    expect(screen.queryByText("Most popular")).toBeNull()
  })

  it("gives a buyer in a regional pricing country the regional price beside a regional pricing label, and strikes nothing through", () => {
    stampTierPrices(TEST_REGIONAL_TIER_PRICES)
    const { container } = renderSection({ ui: <PricingSection /> })

    expect(slotTexts({ attribute: TIER_PRICE_SLOT.REGIONAL_PRICE, container })).toStrictEqual(["$174", "$279", "$629", "$174"])
    expect(slotTexts({ attribute: TIER_PRICE_SLOT.PRICE, container })).toStrictEqual(["$249", "$399", "$899", "$249"])
    expect(
      container.querySelectorAll(`.pv-regional.basis-full[${TIER_PRICE_SLOT.REGIONAL_TEXT}="${pricing.regional.label}"]`),
    ).toHaveLength(3)
    expect(screen.getAllByText(pricing.regional.label)).toHaveLength(3)
    expect(container.querySelector("s")).toBeNull()
    expect(screen.getByRole("checkbox").closest("label")).toHaveTextContent(REGIONAL_OFFER)
    expect(slotTexts({ attribute: TIER_PRICE_SLOT.HOURS, container })).toStrictEqual(["2 hours"])
  })

  it("keeps every regional text out of the page for a buyer at the regular price, so the Worker writes it only for a regional buyer", () => {
    stampTierPrices()
    const { container } = renderSection({ ui: <PricingSection /> })
    const offer = screen.getByRole("checkbox").closest("label")

    expect(offer).toHaveTextContent(/^$/u)
    expect(slotTexts({ attribute: TIER_PRICE_SLOT.REGIONAL_TEXT, container }).every((text) => text === "")).toBe(true)
    expect(container.querySelectorAll(`[${TIER_PRICE_SLOT.REGIONAL_TEXT}="${pricing.regional.label}"]`)).toHaveLength(3)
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
    document.cookie = "regional_pricing=off"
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
    const script = container.querySelector(`script[${TIER_PRICE_SLOT.OFFERS}]`)

    expect(script?.textContent).toContain('"@type":"Offer"')
    expect(script?.textContent).not.toContain('"price"')
  })

  it("describes each tier to search engines as a new product whose offer has its price in the currency the page shows, sold by the organisation that states the refund window of the refunds page once and names it from every offer, and the kit as a developer application offered at those prices", () => {
    stampTierPrices()
    const { container } = renderSection({ ui: <PricingSection /> })
    const script = container.querySelector(`script[type="${CONTENT_TYPE.LD_JSON}"]`)
    const translate = createTranslator({ locale: "en-US", messages: pricing })
    const home = `${APP_URL}${ROUTES.HOME}`
    const returnPolicy = `${home}#return-policy`

    expect(JSON.parse(script?.textContent ?? "")).toStrictEqual({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@id": ORGANIZATION_ID,
          "@type": "Organization",
          hasMerchantReturnPolicy: {
            "@id": returnPolicy,
            "@type": "MerchantReturnPolicy",
            itemCondition: SCHEMA_ITEM_CONDITION.NEW,
            merchantReturnDays: REFUND_TERMS.WITHDRAWAL_DAYS,
            merchantReturnLink: `${APP_URL}${ROUTES.REFUNDS}`,
            refundType: SCHEMA_RETURN_POLICY.FULL_REFUND,
            returnFees: SCHEMA_RETURN_POLICY.FREE_RETURN,
            returnPolicyCategory: SCHEMA_RETURN_POLICY.FINITE_RETURN_WINDOW,
          },
          name: APP_NAME,
          url: APP_URL,
        },
        ...LICENSE_TIERS.map((tier) => ({
          "@id": `${home}#${tier}`,
          "@type": "Product",
          brand: { "@type": "Brand", name: APP_NAME },
          description: translate(`tiers.${tier}.tagline`, CLI_GENERATION_VALUES),
          image: `${APP_URL}${SOCIAL_IMAGE.SITE_PATH}`,
          name: `${APP_NAME} ${pricing.tiers[tier].name}`,
          offers: {
            "@type": "Offer",
            availability: SCHEMA_AVAILABILITY.IN_STOCK,
            hasMerchantReturnPolicy: { "@id": returnPolicy },
            itemCondition: SCHEMA_ITEM_CONDITION.NEW,
            price: LICENSE_TEST_PRICES[tier],
            priceCurrency: CURRENCY_FORMAT.currency,
            seller: { "@id": ORGANIZATION_ID },
            url: `${home}#${MARKETING_SECTION_IDS.PRICING}`,
          },
          sku: tier,
        })),
        {
          "@id": `${home}#application`,
          "@type": "SoftwareApplication",
          applicationCategory: SCHEMA_APPLICATION_CATEGORY.DEVELOPER,
          image: `${APP_URL}${SOCIAL_IMAGE.SITE_PATH}`,
          name: APP_NAME,
          offers: LICENSE_TIERS.map((tier) => ({
            "@type": "Offer",
            hasMerchantReturnPolicy: { "@id": returnPolicy },
            name: pricing.tiers[tier].name,
            price: LICENSE_TEST_PRICES[tier],
            priceCurrency: CURRENCY_FORMAT.currency,
            sku: tier,
            url: `${home}#${MARKETING_SECTION_IDS.PRICING}`,
          })),
          publisher: { "@id": ORGANIZATION_ID },
          url: home,
        },
      ],
    })
  })

  it("names the return policy of a localized home page after that page, links it to the refunds page of the same locale and names it from every offer", () => {
    const locale: SupportedLocale = "de-DE"
    const returnPolicy = `${localizedUrl({ baseUrl: APP_URL, locale, pathname: ROUTES.HOME })}#return-policy`
    const reference = { hasMerchantReturnPolicy: { "@id": returnPolicy } }
    page.locale = locale
    const { container } = renderSection({ locale, ui: <PricingSection /> })
    const script = container.querySelector(`script[type="${CONTENT_TYPE.LD_JSON}"]`)

    expect(JSON.parse(script?.textContent ?? "")).toMatchObject({
      "@graph": [
        {
          hasMerchantReturnPolicy: {
            "@id": returnPolicy,
            merchantReturnLink: localizedUrl({ baseUrl: APP_URL, locale, pathname: ROUTES.REFUNDS }),
          },
        },
        ...LICENSE_TIERS.map(() => ({ offers: reference })),
        { offers: LICENSE_TIERS.map(() => reference) },
      ],
    })
  })
})

describe("machine limits", () => {
  it("shows on each tier card how many machines its key runs on at a time, from LICENSE_ACTIVATION_LIMITS", () => {
    renderSection({ ui: <PricingSection /> })
    const translate = createTranslator({ locale: "en-US", messages: pricing })
    for (const tier of LICENSE_TIERS) {
      const card = screen.getByRole("heading", { name: pricing.tiers[tier].name }).parentElement
      if (!card) {
        throw new Error(`The ${tier} card is missing`)
      }

      const machines = matchedText(translate("machines", { limit: LICENSE_ACTIVATION_LIMITS[tier] }))
      expect(within(card).getByText(machines)).toBeVisible()
    }
  })

  it("lists each tier's features under what is available now and, when it has any, what is arriving, as TIER_FEATURES declares", () => {
    renderSection({ ui: <PricingSection /> })
    const translate = createTranslator({ locale: "en-US", messages: pricing })
    for (const tier of LICENSE_TIERS) {
      const card = screen.getByRole("heading", { name: pricing.tiers[tier].name }).parentElement
      if (!card) {
        throw new Error(`The ${tier} card is missing`)
      }

      const declared: readonly { readonly id: string; readonly status: string }[] = TIER_FEATURES[tier]
      const texts: Readonly<Record<string, string>> = pricing.tiers[tier].features
      const listed = (status: string): string[] =>
        declared.filter((feature) => feature.status === status).map(({ id }) => withFacts(texts[id] ?? ""))
      const expected = {
        [FEATURE_STATUS.ARRIVING]: listed(FEATURE_STATUS.ARRIVING),
        [FEATURE_STATUS.AVAILABLE]: [
          ...listed(FEATURE_STATUS.AVAILABLE),
          translate("machines", { limit: LICENSE_ACTIVATION_LIMITS[tier] }),
        ],
      }
      for (const status of FEATURE_STATUSES.filter((listedStatus) => expected[listedStatus].length > 0)) {
        const list = within(card).getByRole("list", { name: pricing.status[status] })
        expect(
          within(list)
            .getAllByRole("listitem")
            .map((item) => item.textContent),
        ).toStrictEqual(expected[status])
      }

      expect(within(card).queryAllByRole("list")).toHaveLength(FEATURE_STATUSES.filter((status) => expected[status].length > 0).length)
    }
  })
})

describe("marketing content and purchase links", () => {
  it("offers a working install command for every package manager", async () => {
    const user = userEvent.setup({ delay: null })
    renderSection({ ui: <HeroSection /> })
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      createTranslator({ locale: I18N.DEFAULT_LOCALE, messages: english.hero }).markup("title", { accent: (chunks: string) => chunks }),
    )
    expect(screen.getByRole("link", { name: english.hero.ctaPrimary })).toHaveAttribute("href", PRICING_HREF)
    expect(screen.getByRole("link", { name: english.hero.ctaSecondary })).toHaveAttribute("href", FOUNDATION_HREF)
    for (const [runner, command] of [
      ["bun", "bunx"],
      ["npm", "npx"],
      ["pnpm", "pnpm dlx"],
      ["yarn", "yarn dlx"],
    ] as const) {
      await user.click(screen.getByRole("radio", { name: runner }))
      expect(screen.getByRole("radio", { name: runner })).toBeChecked()
      expect(screen.getByText(`${command} ${SCAFFOLD_TARGET}`, { selector: ".truncate" })).toBeVisible()
    }

    await user.click(screen.getByRole("button", { name: english.hero.surface.copy }))
    expect(await navigator.clipboard.readText()).toBe(`${PACKAGE_MANAGER.YARN.exec} ${SCAFFOLD_TARGET}`)
  })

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
      new Intl.NumberFormat("en-US", CURRENCY_FORMAT).format(CONSULTING_HOURLY_RATE),
    )
  })

  it("exposes every FAQ answer through its question and keeps the contact link available", async () => {
    const user = userEvent.setup({ delay: null })
    renderSection({ ui: <FaqSection /> })
    for (const [id, item] of Object.entries(english.faq.items)) {
      const trigger = screen.getByRole("button", { name: withFacts(FAQ_QUESTIONS.get(id) ?? "") })
      if (trigger.getAttribute("aria-expanded") !== "true") {
        await user.click(trigger)
      }

      expect(trigger).toHaveAttribute("aria-expanded", "true")
      const panel = document.querySelector(`[id="${trigger.getAttribute("aria-controls") ?? ""}"]`)
      expect(panel).toBeVisible()
      expect(panel).toHaveTextContent(factText(item.answer))
    }

    expect(screen.getByRole("link", { name: english.faq.contact })).toHaveAttribute("href", "mailto:hello@saasyland.com")
    expect(screen.getByText(english.faq.contactNote.replace("{email}", CONTACT_EMAIL))).toBeVisible()
  })

  it("answers whether there is a free version and whether the CLI writes Next.js, with links to the open-source page, the TanStack Start page and the roadmap", async () => {
    const user = userEvent.setup({ delay: null })
    renderSection({
      ui: (
        <FaqSection>
          <ProductFaqItems />
        </FaqSection>
      ),
    })
    await user.click(screen.getByRole("button", { name: faqLicense.items.free.question }))
    expect(screen.getByRole("link", { name: "see what the open-source code includes" })).toHaveAttribute("href", ROUTES.OPEN_SOURCE)

    await user.click(screen.getByRole("button", { name: faqLicense.items.nextjs.question }))
    expect(screen.getByRole("link", { name: "TanStack\u00A0Start on React" })).toHaveAttribute("href", ROUTES.TANSTACK_START)
    expect(screen.getByRole("link", { name: "roadmap" })).toHaveAttribute("href", ROUTES.DOCS.PROJECT.ROADMAP)
  })
})

describe("claims, comparisons and the foundation cards", () => {
  it("preserves the evidence behind each claim", () => {
    renderSection({
      ui: (
        <>
          <RecordSection />
          <QualitySection />
        </>
      ),
    })
    for (const item of Object.values(recordFacts.items)) {
      expect(screen.getByText(factText(item.claim), { selector: "dt" })).toBeVisible()
      expect(screen.getByText(factText(item.evidence))).toBeVisible()
    }

    expect(screen.getByText(REPOSITORY_FACTS.coverageCommand)).toBeInTheDocument()
    expect(
      screen.getByText(`Test Files ${String(REPOSITORY_FACTS.testFiles)} passed (${String(REPOSITORY_FACTS.testFiles)})`),
    ).toBeInTheDocument()
    expect(screen.getByText(/% Branch\s+100/u)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: english.quality.cta })).toHaveAttribute("href", PRICING_HREF)
    expect(screen.getByRole("link", { name: qualityContent.coverageLink })).toHaveAttribute("href", ROUTES.DOCS.TESTING.COVERAGE)
  })

  it("keeps comparison choices, dimensions, and pricing navigation together", () => {
    renderSection({ ui: <CompareSection /> })
    for (const item of Object.values(english.compare.options)) {
      expect(screen.getByText(item.title)).toBeVisible()
      expect(screen.getByText(factText(item.body))).toBeVisible()
    }

    for (const item of Object.values(english.compare.dimensions)) {
      expect(screen.getByText(item.label)).toBeVisible()
    }

    expect(screen.getByRole("link", { name: english.compare.cta })).toHaveAttribute("href", PRICING_HREF)
  })

  it("pairs the page designer with the course showcase", () => {
    renderSection({ ui: <StudioSection /> })
    expect(screen.getByRole("heading", { name: english.studio.builder.title })).toBeVisible()
    expect(screen.getByLabelText(english.studio.builder.imageAlt)).toHaveAttribute("preload", "none")
    expect(screen.getByRole("heading", { name: masterclass.title })).toBeVisible()
    expect(screen.getByRole("link", { name: masterclass.browse })).toHaveAttribute("href", "/courses")
  })

  it("highlights only the hovered foundation card and resets the highlight on exit", async () => {
    const { container } = renderSection({ ui: <LineSection /> })
    const title = screen.getByRole("heading", { name: lineFacts.stations.auth.title })

    const card = title.parentElement?.parentElement
    if (!card) {
      throw new Error("Foundation card is missing")
    }

    fireEvent.mouseEnter(card)
    expect(card).toHaveClass("group")
    expect(glowOf(card)).toBeInTheDocument()
    expect(screen.getByText(matchedText(english.line.stations.auth.body))).toHaveClass(
      "text-muted-foreground",
      "group-hover:text-foreground",
    )

    const grid = container.querySelector(".grid.gap-px")
    if (!grid) {
      throw new Error("Foundation grid is missing")
    }

    fireEvent.mouseLeave(grid)
    await waitFor(() => {
      expect(glowOf(card)).toBeNull()
    })
  })
})

describe("closing call to action", () => {
  it("gives each closing call to action its intended destination", () => {
    const { container } = renderSection({
      ui: (
        <>
          <ManifestoSection />
          <RallySection />
          <GateSection />
          <StackSection />
        </>
      ),
    })
    expect(screen.getByRole("link", { name: withoutMarkup(english.manifesto.p3) })).toHaveAttribute("href", PRICING_HREF)
    expect(screen.getAllByRole("link", { name: english.rally.ctaPrimary }).map((link) => link.getAttribute("href"))).toContain(CLI_HREF)
    expect(screen.getByRole("link", { name: gateContent.ctaSecondary })).toHaveAttribute("href", "/docs")
    const assurance = factText(english.gate.assurance)
    const closing = screen.getByText((_, element) => element?.tagName === "P" && matchedText(element.textContent) === assurance)
    expect(closing).toBeVisible()
    expect(closing.querySelector("code")).toHaveTextContent(CLI_INIT_COMMAND)
    expect(closing.querySelector("code .inline-block")).toHaveTextContent(SCAFFOLD_DIR)
    const stack = screen.getByText(english.stack.title).parentElement
    expect(stack).not.toBeNull()
    expect(within(stack ?? document.body).getAllByText("Cloudflare")).toHaveLength(2)
    expect(container.querySelector('linearGradient[id="accent-stroke-manifesto"]')).toBeInTheDocument()
  })

  it("never marks a call to action to a section of the home page as the current page", () => {
    const { container } = renderSection({
      ui: (
        <>
          <HeroSection />
          <QualitySection />
          <CompareSection />
          <ManifestoSection />
          <RallySection />
          <GateSection />
        </>
      ),
    })
    const sectionLinks = container.querySelectorAll(`a[href^="${SECTION_HREF}"]`)

    expect(sectionLinks).toHaveLength(8)
    for (const link of sectionLinks) {
      expect(link).not.toHaveAttribute("aria-current")
    }
  })
})

const caseCard = (name: string): HTMLElement => {
  const card = screen.getByRole("heading", { level: 3, name }).parentElement
  if (!card) {
    throw new Error(`The ${name} card is missing`)
  }

  return card
}

describe("customer cases", () => {
  it("shows every product with its status, kind, body and modules", () => {
    renderSection({ ui: <CasesSection /> })

    expect(screen.getByRole("heading", { level: 2, name: english.cases.title })).toBeVisible()
    expect(screen.getAllByRole("heading", { level: 3 }).map(({ textContent }) => textContent)).toStrictEqual(
      PRODUCT_CASES.map(({ name }) => name),
    )
    for (const product of PRODUCT_CASES) {
      const card = caseCard(product.name)
      const item = english.cases.items[product.id]

      const meta = `${english.cases.status[product.status]}·${item.kind}`

      expect(within(card).getByText((_, element) => element?.tagName === "P" && element.textContent === meta)).toBeVisible()
      expect(within(card).getByText(factText(item.body))).toBeVisible()
      expect(within(card).getByText(matchedText(item.modules))).toBeVisible()
    }
  })

  it("links each product whose waitlist is open to its site in a new tab, and leaves products that are not live unlinked", () => {
    renderSection({ ui: <CasesSection /> })
    const linked = PRODUCT_CASES.flatMap((product) => (product.status === PRODUCT_CASE_STATUS.WAITLIST ? [product] : []))
    const unlinked = PRODUCT_CASES.filter((product) => product.status === PRODUCT_CASE_STATUS.LATER)

    expect(linked.map(({ name, url }) => [name, url])).toStrictEqual([
      [REACTPROJECTS_FACTS.reactprojects, REACTPROJECTS_URL],
      [ANGULARPROJECTS_FACTS.angularprojects, ANGULARPROJECTS_URL],
    ])
    for (const product of linked) {
      const link = within(caseCard(product.name)).getByRole("link", { name: product.name })

      expect(link).toHaveAttribute("href", product.url)
      expect(link).toHaveAttribute("target", "_blank")
      expect(link).toHaveAttribute("rel", "noreferrer")
    }

    expect(unlinked.length).toBeGreaterThan(0)
    for (const product of unlinked) {
      expect(within(caseCard(product.name)).queryByRole("link")).not.toBeInTheDocument()
    }

    expect(screen.getByRole("link", { name: english.cases.inviteCta })).toHaveAttribute(
      "href",
      "mailto:hello@saasyland.com?subject=Built%20on%20SaaSy%20Land",
    )
  })

  it("lays the products out in three columns from the large breakpoint and highlights only the hovered one", async () => {
    const { container } = renderSection({ ui: <CasesSection /> })

    const grid = container.querySelector(".grid.gap-px")
    if (!grid) {
      throw new Error("Cases grid is missing")
    }

    const [first, second] = PRODUCT_CASES.map(({ name }) => caseCard(name).parentElement)
    if (!first || !second) {
      throw new Error("Case cards are missing")
    }

    expect(grid).toHaveClass("lg:grid-cols-3")
    fireEvent.mouseEnter(first)
    expect(first).toHaveClass("group")
    expect(glowOf(first)).toBeInTheDocument()
    expect(glowOf(second)).toBeNull()
    fireEvent.mouseEnter(second)
    expect(glowOf(second)).toBeInTheDocument()
    await waitFor(() => {
      expect(glowOf(first)).toBeNull()
    })
    fireEvent.mouseLeave(grid)
    await waitFor(() => {
      expect(glowOf(second)).toBeNull()
    })
  })
})

describe("record evidence", () => {
  it.each(I18N.SUPPORTED_LOCALES)("cites the paths and commands exactly as the repository spells them in %s", (locale) => {
    renderSection({ locale, ui: <RecordSection /> })
    const evidence = screen
      .getAllByRole("definition")
      .map(({ textContent }) => textContent)
      .join("\n")

    for (const code of EVIDENCE_CODE) {
      expect(evidence).toContain(code)
    }
  })
})

describe("positioning in the CLI section and beside the tiers", () => {
  it("names the stack the CLI writes today from its templates and links the roadmap for the others", () => {
    renderSection({ ui: <CliSection /> })
    const label = (choice: (typeof GENERATED_STACK)[number]): string =>
      new Intl.ListFormat(I18N.DEFAULT_LOCALE, { type: "disjunction" }).format(
        CLI_TEMPLATE_SUPPORT.choices[choice].flatMap((option) =>
          Object.entries(stackMessages[choice].options)
            .filter(([id]) => id === option)
            .map(([, text]) => text),
        ),
      )
    const sentence = createTranslator({ locale: I18N.DEFAULT_LOCALE, messages: english.cli }).markup("stack", {
      ...Object.fromEntries(GENERATED_STACK.map((choice) => [choice, label(choice)])),
      roadmap: (chunks: string) => chunks,
    })

    expect(screen.getByText((_, element) => element?.tagName === "P" && element.textContent === sentence)).toBeVisible()
    expect(screen.getByRole("link", { name: "roadmap" })).toHaveAttribute("href", ROUTES.DOCS.PROJECT.ROADMAP)
  })

  it("offers the free MIT source and consulting under other options, and the Agency licence only as a tier", () => {
    renderSection({ ui: <PricingSection /> })

    const others = screen.getByRole("heading", { name: english.pricing.otherOptions }).parentElement
    if (!others) {
      throw new Error("Other options are missing")
    }

    expect(within(others).getAllByRole("listitem")).toHaveLength(2)
    expect(within(others).getByRole("heading", { name: pricingFacts.free.title })).toBeVisible()
    expect(within(others).getByText(factText(pricingFacts.free.body))).toBeVisible()
    expect(within(others).getByRole("link", { name: pricingFacts.free.cta })).toHaveAttribute("href", APP_GITHUB_URL)
    expect(within(others).getByText(pricingFacts.free.period).previousElementSibling).toHaveTextContent(
      new Intl.NumberFormat("en-US", CURRENCY_FORMAT).format(0),
    )
    expect(within(others).getByRole("heading", { name: pricingLicense.consulting.title })).toBeVisible()
    expect(within(others).queryByRole("link", { name: pricing.tiers.agency.cta })).not.toBeInTheDocument()
    expect(screen.getAllByRole("link", { name: pricing.tiers.agency.cta })).toHaveLength(1)
    expect(screen.getByText(pricing.tiers.agency.whoFor)).toBeVisible()
  })
})
