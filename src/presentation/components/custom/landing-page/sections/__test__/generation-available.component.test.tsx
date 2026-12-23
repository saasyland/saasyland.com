import type { ReactElement } from "react"

import { cleanup, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider, createTranslator } from "use-intl"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { stubIdleObservers } from "~/src/platform/testing/lib/idle-observers"
import { stubMatchMedia } from "~/src/platform/testing/lib/match-media"
import { present } from "~/src/platform/testing/lib/present"
import { renderWithRouter } from "~/src/platform/testing/lib/render"

import { MotionProvider } from "~/src/providers/motion-provider"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { CLI_GENERATION, CLI_GENERATION_VALUES, CLI_INIT_COMMAND } from "~/src/data/cli"
import { BILLING_GENERATION } from "~/src/data/marketing"
import { FEATURE_STATUS, type FeatureStatus } from "~/src/data/navigation.constants"

import { PostCta } from "~/src/presentation/components/custom/blog/post-cta"
import { CliSection } from "~/src/presentation/components/custom/landing-page/sections/cli-section"
import { FaqSection } from "~/src/presentation/components/custom/landing-page/sections/faq-section"
import { GateSection } from "~/src/presentation/components/custom/landing-page/sections/gate-section"
import { HeroSection } from "~/src/presentation/components/custom/landing-page/sections/hero-section"
import { LineSection } from "~/src/presentation/components/custom/landing-page/sections/line-section"
import { PricingSection } from "~/src/presentation/components/custom/landing-page/sections/pricing-section"

import pricing from "~/messages/en-US/components.custom.pricing.json"
import blog from "~/messages/en-US/pages.blog.json"
import faqFacts from "~/messages/en-US/pages.landing.faq.repository-facts.json"
import landing from "~/messages/en-US/pages.landing.json"

const cliGeneration = vi.hoisted(() => vi.fn<() => FeatureStatus>())

vi.mock(import("~/src/data/cli"), async (importOriginal) => {
  const actual = await importOriginal()
  cliGeneration.mockReturnValue(actual.CLI_GENERATION)

  return {
    ...actual,

    get CLI_GENERATION() {
      return cliGeneration()
    },

    get CLI_GENERATION_VALUES() {
      return { ...actual.CLI_GENERATION_VALUES, generation: cliGeneration() }
    },
  }
})

const MESSAGE_KEY = "message"

const plain = (message: string): string =>
  createTranslator({ locale: I18N.DEFAULT_LOCALE, messages: { [MESSAGE_KEY]: message } }).markup(MESSAGE_KEY, {
    ...REPOSITORY_FACTS,
    ...CLI_GENERATION_VALUES,
    accent: (chunks: string) => chunks,
    billing: BILLING_GENERATION,
    code: (chunks: string) => chunks,
    command: () => CLI_INIT_COMMAND,
    strong: (chunks: string) => chunks,
  })

const renderSection = (ui: ReactElement) =>
  renderWithRouter({
    ui: (
      <IntlProvider locale={I18N.DEFAULT_LOCALE} messages={getTestMessages(I18N.DEFAULT_LOCALE)} timeZone="UTC">
        <MotionProvider>{ui}</MotionProvider>
      </IntlProvider>
    ),
  })

beforeEach(() => {
  cliGeneration.mockReturnValue(FEATURE_STATUS.AVAILABLE)
  stubIdleObservers()
  stubMatchMedia(() => true)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe("copy once project generation is available", () => {
  it("writes every generation sentence in its available variant, with the init command", async () => {
    const user = userEvent.setup({ delay: null })

    expect(CLI_GENERATION).toBe(FEATURE_STATUS.AVAILABLE)

    const { container } = renderSection(
      <>
        <HeroSection />
        <CliSection />
        <LineSection />
        <FaqSection />
        <GateSection />
        <PostCta />
      </>,
    )
    await user.click(screen.getByRole("button", { name: plain(faqFacts.items.q1.question) }))

    for (const message of [
      landing.hero.description,
      landing.cli.lead,
      landing.cli.generates,
      landing.cli.reuse.body,
      landing.line.stations.edge.body,
      landing.faq.items.q1.answer,
      landing.gate.assurance,
      blog.post.cta.body,
    ]) {
      expect(container.textContent).toContain(plain(message))
    }

    expect(container.textContent).toContain(CLI_INIT_COMMAND)
  })

  it("gives the Core card its available tagline", () => {
    renderSection(<PricingSection />)

    const card = present(screen.getByRole("heading", { name: pricing.tiers.core.name }).parentElement)

    expect(within(card).getByText(plain(pricing.tiers.core.tagline))).toBeVisible()
  })
})
