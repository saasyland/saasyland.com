import type { ReactElement } from "react"

import { screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider, createTranslator } from "use-intl"
import { beforeEach, describe, expect, it } from "vite-plus/test"

import { MotionProvider } from "~/src/providers/motion-provider"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { CLI } from "~/src/modules/_core/constants/cli"
import { FEATURE } from "~/src/modules/_core/constants/feature"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { stubMatchMedia } from "~/src/lib/testing/lib/match-media"
import { present } from "~/src/lib/testing/lib/present"
import { renderWithRouter } from "~/src/lib/testing/render/render"

import { PostCta } from "~/src/presentation/components/custom/blog/post-cta"
import { CliSection } from "~/src/presentation/components/custom/landing-page/cli-section"
import { FaqSection } from "~/src/presentation/components/custom/landing-page/faq-section"
import { GateSection } from "~/src/presentation/components/custom/landing-page/gate-section"
import { HeroSection } from "~/src/presentation/components/custom/landing-page/hero-section"
import { LineSection } from "~/src/presentation/components/custom/landing-page/line-section"
import { PricingSection } from "~/src/presentation/components/custom/landing-page/pricing-section"

import pricing from "~/messages/en-US/components.custom.pricing.json"
import blog from "~/messages/en-US/pages.blog.json"
import faqFacts from "~/messages/en-US/pages.landing.faq.repository-facts.json"
import landing from "~/messages/en-US/pages.landing.json"

const MESSAGE_KEY = "message"

const plain = (message: string): string =>
  createTranslator({ locale: I18N.DEFAULT_LOCALE, messages: { [MESSAGE_KEY]: message } }).markup(MESSAGE_KEY, {
    ...REPOSITORY_FACTS,
    ...CLI.GENERATION_VALUES,
    accent: (chunks: string) => chunks,
    billing: CLI.BILLING_GENERATION,
    code: (chunks: string) => chunks,
    command: () => CLI.LINE.INIT.command,
    strong: (chunks: string) => chunks,
  })

const renderSection = (ui: ReactElement) =>
  renderWithRouter({
    ui: (
      <IntlProvider locale={I18N.DEFAULT_LOCALE} messages={getTestMessages(I18N.DEFAULT_LOCALE)} timeZone={I18N.DEFAULT_TIMEZONE}>
        <MotionProvider>{ui}</MotionProvider>
      </IntlProvider>
    ),
  })

beforeEach(() => {
  stubMatchMedia(() => true)
})

describe("copy once project generation is available", () => {
  it("writes every generation sentence in its available variant, with the init command", async () => {
    const user = userEvent.setup({ delay: null })

    expect(CLI.GENERATION_VALUES.generation).toBe(FEATURE.STATUS.AVAILABLE)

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

    expect(container.textContent).toContain(CLI.LINE.INIT.command)
  })

  it("gives the Core card its available tagline", () => {
    renderSection(<PricingSection />)

    const card = present(screen.getByRole("heading", { name: pricing.tiers.core.name }).parentElement)

    expect(within(card).getByText(plain(pricing.tiers.core.tagline))).toBeVisible()
  })
})
