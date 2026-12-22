import type { ComponentProps } from "react"

import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider } from "use-intl"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { CURRENCY_FORMAT } from "~/src/modules/_core/constants/pricing"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { LICENSE_TEST_PRICES } from "~/src/modules/license/__test__/fixtures/polar-product"
import { stampTierPrices } from "~/src/modules/license/__test__/fixtures/tier-prices"
import { LICENSE_ACTIVATION_LIMITS, LICENSE_TIER } from "~/src/modules/license/license.constants"

import { PostFaq } from "~/src/presentation/components/custom/blog/post-faq"

const ENTRIES = [
  { answer: "Core costs <corePrice></corePrice> and runs on {coreMachines, number} machines.", question: "What does Core cost?" },
  { answer: "The site has {testFiles, number} test files.", question: "Is coverage held at {coverageThreshold, number}%?" },
]

interface RenderedFaq extends ComponentProps<typeof PostFaq> {
  readonly locale?: SupportedLocale
}

const renderFaq = ({ locale = I18N.DEFAULT_LOCALE, ...props }: RenderedFaq) =>
  render(
    <IntlProvider locale={locale} messages={getTestMessages(locale)} timeZone="UTC">
      <PostFaq {...props} />
    </IntlProvider>,
  )

afterEach(cleanup)

describe("PostFaq", () => {
  it.each(I18N.SUPPORTED_LOCALES)(
    "renders each question and answer with the prices, limits and counts the code defines in %s",
    async (locale) => {
      const user = userEvent.setup({ delay: null })
      const number = new Intl.NumberFormat(locale)
      const price = new Intl.NumberFormat(locale, CURRENCY_FORMAT).format(LICENSE_TEST_PRICES[LICENSE_TIER.CORE])
      const answers = [
        `Core costs ${price} and runs on ${number.format(LICENSE_ACTIVATION_LIMITS[LICENSE_TIER.CORE])} machines.`,
        `The site has ${number.format(REPOSITORY_FACTS.testFiles)} test files.`,
      ]
      stampTierPrices()
      renderFaq({ entries: ENTRIES, locale })

      const questions = ["What does Core cost?", `Is coverage held at ${number.format(REPOSITORY_FACTS.coverageThreshold)}%?`]
      for (const [index, question] of questions.entries()) {
        await user.click(screen.getByText(question))
        const answer = answers[index]?.replaceAll(/\s/gu, " ")

        expect(screen.getByText((_, element) => element?.textContent.replaceAll(/\s/gu, " ") === answer, { selector: "p" })).toBeVisible()
      }
    },
  )

  it("renders each question as a level-three heading in the summary of a native disclosure of one group, its answer in the HTML while closed, so it opens before hydration and one at a time", () => {
    stampTierPrices()
    const { container } = renderFaq({ entries: ENTRIES })
    const disclosures = [...container.querySelectorAll("details")]
    const [name] = disclosures.map((disclosure) => disclosure.getAttribute("name"))
    const [, coverageDisclosure] = disclosures

    expect(disclosures.map((disclosure) => disclosure.querySelector(":scope > summary > h3")?.textContent)).toStrictEqual([
      "What does Core cost?",
      `Is coverage held at ${String(REPOSITORY_FACTS.coverageThreshold)}%?`,
    ])
    expect(disclosures.map(({ open }) => open)).toStrictEqual([false, false])
    expect(new Set(disclosures.map((disclosure) => disclosure.getAttribute("name"))).size).toBe(1)
    expect(name).toMatch(/\S/u)
    expect(coverageDisclosure).toHaveTextContent(
      `The site has ${new Intl.NumberFormat(I18N.DEFAULT_LOCALE).format(REPOSITORY_FACTS.testFiles)} test files.`,
    )
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  it("renders no question for a post without a FAQ", () => {
    const { container } = renderFaq({})

    expect(container.querySelector("details")).not.toBeInTheDocument()
  })
})
