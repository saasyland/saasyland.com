import { CHOICE } from "@saasyland/stack"
import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createTranslator } from "use-intl"
import { beforeEach, describe, expect, it } from "vite-plus/test"

import { formattedText, matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { CLI } from "~/src/modules/_core/constants/cli"
import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { stubMatchMedia } from "~/src/lib/testing/lib/match-media"
import { present } from "~/src/lib/testing/lib/present"

import { factText, renderSection, withFacts } from "~/src/presentation/components/custom/landing-page/__test__/fixtures/marketing-section"
import { CliSection } from "~/src/presentation/components/custom/landing-page/cli-section"
import { CompareSection } from "~/src/presentation/components/custom/landing-page/compare-section"
import { FaqSection } from "~/src/presentation/components/custom/landing-page/faq-section"
import { GateSection } from "~/src/presentation/components/custom/landing-page/gate-section"
import { HeroSection } from "~/src/presentation/components/custom/landing-page/hero-section"
import { LineSection } from "~/src/presentation/components/custom/landing-page/line-section"
import { ManifestoSection } from "~/src/presentation/components/custom/landing-page/manifesto-section"
import { QualitySection } from "~/src/presentation/components/custom/landing-page/quality-section"
import { RallySection } from "~/src/presentation/components/custom/landing-page/rally-section"
import { RecordSection } from "~/src/presentation/components/custom/landing-page/record-section"
import { StackSection } from "~/src/presentation/components/custom/landing-page/stack-section"
import { StudioSection } from "~/src/presentation/components/custom/landing-page/studio-section"
import { ProductFaqItems } from "~/src/presentation/components/custom/product-pages/product-faq-items"

import faqLicense from "~/messages/en-US/pages.landing.faq.license.json"
import faqFacts from "~/messages/en-US/pages.landing.faq.repository-facts.json"
import gateContent from "~/messages/en-US/pages.landing.gate.content.json"
import english from "~/messages/en-US/pages.landing.json"
import lineFacts from "~/messages/en-US/pages.landing.line.repository-facts.json"
import qualityContent from "~/messages/en-US/pages.landing.quality.content.json"
import recordFacts from "~/messages/en-US/pages.landing.record.repository-facts.json"
import masterclass from "~/messages/en-US/pages.landing.studio.masterclass.json"
import stackMessages from "~/messages/en-US/stack.json"
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const GENERATED_STACK = [CHOICE.FRAMEWORK, CHOICE.LIBRARY, CHOICE.DEPLOYMENT] as const

const FAQ_QUESTIONS = new Map(Object.entries(faqFacts.items).map(([id, { question }]) => [id, question]))

const withoutMarkup = (message: string): string =>
  createTranslator({ locale: I18N.SUPPORTED_LOCALE.EN_US, messages: { message } }).markup("message", { accent: (chunks) => chunks })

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
const PRICING_HREF = `${SECTION_HREF}${ELEMENT_IDS.MARKETING_SECTION.PRICING}`
const CLI_HREF = `${SECTION_HREF}${ELEMENT_IDS.MARKETING_SECTION.CLI}`
const FOUNDATION_HREF = `${SECTION_HREF}${ELEMENT_IDS.MARKETING_SECTION.FOUNDATION}`

beforeEach(() => {
  stubMatchMedia(() => true)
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

    await Array.fromAsync(
      [
        ["bun", "bunx"],
        ["npm", "npx"],
        ["pnpm", "pnpm dlx"],
        ["yarn", "yarn dlx"],
      ] as const,
      async ([runner, command]) => {
        await user.click(screen.getByRole("radio", { name: runner }))

        expect(screen.getByRole("radio", { name: runner })).toBeChecked()
        expect(
          screen.getByText(`${command} ${CLI.RELEASE.SPEC} ${CLI.COMMAND.INIT} ${CLI.SCAFFOLD.DIR}`, { selector: ".truncate" }),
        ).toBeVisible()
      },
    )

    await user.click(screen.getByRole("button", { name: english.hero.surface.copy }))

    await expect(navigator.clipboard.readText()).resolves.toBe(
      `${CLI.PACKAGE_MANAGER.YARN.exec} ${CLI.RELEASE.SPEC} ${CLI.COMMAND.INIT} ${CLI.SCAFFOLD.DIR}`,
    )
  })

  it("exposes every FAQ answer through its question and keeps the contact link available", async () => {
    const user = userEvent.setup({ delay: null })
    renderSection({ ui: <FaqSection /> })
    const items = Object.entries(english.faq.items).map(([id, { answer }]) => {
      const question = present(FAQ_QUESTIONS.get(id))

      return { answer: factText(answer), trigger: screen.getByRole("button", { name: withFacts(question) }) }
    })
    const [first, ...others] = items

    expect(items.filter(({ trigger }) => trigger.getAttribute("aria-expanded") === "true")).toStrictEqual([first])

    await Array.fromAsync([...others, present(first)], async ({ answer, trigger }) => {
      await user.click(trigger)

      expect(trigger).toHaveAttribute("aria-expanded", "true")

      const panel = document.querySelector(`[id="${present(trigger.getAttribute("aria-controls"))}"]`)

      expect(panel).toBeVisible()
      expect(panel).toHaveTextContent(answer)
    })

    expect(screen.getByRole("link", { name: english.faq.contact })).toHaveAttribute("href", "mailto:hello@saasyland.com")
    expect(screen.getByText(formattedText({ message: english.faq.contactNote, values: { email: CONTACT_EMAIL } }))).toBeVisible()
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
    expect(screen.getByText(`Test Files ${REPOSITORY_FACTS.testFiles} passed (${REPOSITORY_FACTS.testFiles})`)).toBeInTheDocument()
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
    expect(screen.getByRole("link", { name: masterclass.browse })).toHaveAttribute("href", ROUTES.COURSES.INDEX)
  })

  it("highlights only the hovered foundation card and resets the highlight on exit", async () => {
    const { container } = renderSection({ ui: <LineSection /> })
    const title = screen.getByRole("heading", { name: lineFacts.stations.auth.title })

    const card = present(title.parentElement?.parentElement)

    fireEvent.mouseEnter(card)

    expect(card).toHaveClass("group")
    expect(glowOf(card)).toBeInTheDocument()
    expect(screen.getByText(matchedText(english.line.stations.auth.body))).toHaveClass(
      "text-muted-foreground",
      "group-hover:text-foreground",
    )

    const grid = present(container.querySelector(".grid.gap-px"))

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
    expect(screen.getByRole("link", { name: gateContent.ctaSecondary })).toHaveAttribute("href", ROUTES.DOCS.INDEX)

    const assurance = factText(english.gate.assurance)
    const closing = screen.getByText((_, element) => matchedText(present(element).textContent) === assurance, { selector: "p" })

    expect(closing).toBeVisible()
    expect(closing.querySelector("code")).toHaveTextContent(CLI.LINE.INIT.command)
    expect(closing.querySelector("code .inline-block")).toHaveTextContent(CLI.SCAFFOLD.DIR)

    const stack = screen.getByText(english.stack.title).parentElement

    expect(stack).not.toBeNull()
    expect(within(present(stack)).getAllByText("Cloudflare")).toHaveLength(2)
    expect(container.querySelector("linearGradient")).toBeInTheDocument()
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
        CLI.TEMPLATE_SUPPORT.choices[choice].flatMap((option) =>
          Object.entries(stackMessages[choice].options)
            .filter(([id]) => id === option)
            .map(([, text]) => text),
        ),
      )
    const sentence = createTranslator({ locale: I18N.DEFAULT_LOCALE, messages: english.cli }).markup("stack", {
      ...Object.fromEntries(GENERATED_STACK.map((choice) => [choice, label(choice)])),
      roadmap: (chunks: string) => chunks,
    })

    expect(screen.getByText((_, element) => element?.textContent === sentence, { selector: "p" })).toBeVisible()
    expect(screen.getByRole("link", { name: "roadmap" })).toHaveAttribute("href", ROUTES.DOCS.PROJECT.ROADMAP)
  })
})
