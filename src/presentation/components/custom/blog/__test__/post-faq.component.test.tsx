import type { ComponentProps } from "react"

import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider } from "use-intl"
import { describe, expect, it } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { LICENSE_TEST_PRICES } from "~/src/modules/license/__test__/fixtures/polar-product"
import { stampTierPrices } from "~/src/modules/license/__test__/fixtures/tier-prices"
import { LICENSE } from "~/src/modules/license/license.constants"

import { PostFaq } from "~/src/presentation/components/custom/blog/post-faq"

const ENTRIES = [
  { answer: "Core costs <corePrice></corePrice> and runs on {coreMachines, number} machines.", question: "What does Core cost?" },
  { answer: "The site has {testFiles, number} test files.", question: "Is coverage held at {coverageThreshold, number}%?" },
]

const renderFaq = ({
  locale = I18N.DEFAULT_LOCALE,
  ...props
}: ComponentProps<typeof PostFaq> & {
  readonly locale?: I18n["locale"]
}) =>
  render(
    <IntlProvider locale={locale} messages={getTestMessages(locale)} timeZone={I18N.DEFAULT_TIMEZONE}>
      <PostFaq {...props} />
    </IntlProvider>,
  )

describe(PostFaq, () => {
  it.each(I18N.SUPPORTED_LOCALES)(
    "renders each question and answer with the prices, limits and counts the code defines in %s",
    async (locale) => {
      const user = userEvent.setup({ delay: null })
      const number = new Intl.NumberFormat(locale)
      const price = new Intl.NumberFormat(locale, I18N.FORMATS.number.price).format(LICENSE_TEST_PRICES[LICENSE.TIER.CORE])
      const answers = [
        `Core costs ${price} and runs on ${number.format(LICENSE.ACTIVATION_LIMITS[LICENSE.TIER.CORE])} machines.`,
        `The site has ${number.format(REPOSITORY_FACTS.testFiles)} test files.`,
      ]
      stampTierPrices()
      renderFaq({ entries: ENTRIES, locale })

      const questions = ["What does Core cost?", `Is coverage held at ${number.format(REPOSITORY_FACTS.coverageThreshold)}%?`]
      await Array.fromAsync(questions.entries(), async ([index, question]) => {
        await user.click(screen.getByText(question))
        const answer = answers[index]?.replaceAll(/\s/gu, " ")

        expect(screen.getByText((_, element) => element?.textContent.replaceAll(/\s/gu, " ") === answer, { selector: "p" })).toBeVisible()
      })
    },
  )

  it("renders each question as a level-three heading in the summary of a native disclosure of one group, its answer in the HTML while closed, so it opens before hydration and one at a time", () => {
    stampTierPrices()
    const { container } = renderFaq({ entries: ENTRIES })
    const disclosures = [...container.querySelectorAll("details")]
    const [name] = disclosures.map((disclosure) => disclosure.getAttribute("name"))

    expect(disclosures.map((disclosure) => disclosure.querySelector(":scope > summary > h3")?.textContent)).toStrictEqual([
      "What does Core cost?",
      `Is coverage held at ${REPOSITORY_FACTS.coverageThreshold}%?`,
    ])
    expect(disclosures.map(({ open }) => open)).toStrictEqual([false, false])
    expect(new Set(disclosures.map((disclosure) => disclosure.getAttribute("name"))).size).toBe(1)
    expect(name).toMatch(/\S/u)
    expect(disclosures[1]).toHaveTextContent(
      `The site has ${new Intl.NumberFormat(I18N.DEFAULT_LOCALE).format(REPOSITORY_FACTS.testFiles)} test files.`,
    )
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  it("renders no question for a post without a FAQ", () => {
    const { container } = renderFaq({})

    expect(container.querySelector("details")).not.toBeInTheDocument()
  })
})
