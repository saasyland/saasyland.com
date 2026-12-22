import { CHOICE, CHOICE_GROUP, NONE } from "@saasyland/stack"
import { cleanup, screen } from "@testing-library/react"
import { IntlProvider, type Messages, createTranslator } from "use-intl"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"
import { renderWithRouter } from "~/src/platform/testing/lib/render"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { cliGeneratedAnswers, cliLaterGroups } from "~/src/lib/cli"

import { CliStack } from "~/src/presentation/components/custom/landing-page/components/cli-stack"

import section from "~/messages/en-US/pages.landing.features.json"
import { ROUTES } from "~/src/routes"

const t = createTranslator<Messages>({ locale: I18N.DEFAULT_LOCALE, messages: getTestMessages(I18N.DEFAULT_LOCALE) })

const label = ([choiceId, optionId]: readonly [string, string]): string => t(`stack.${choiceId}.options.${optionId}`)

afterEach(() => {
  cleanup()
})

describe("the stack strip's row of what the CLI generates", () => {
  it("names only what the templates generate today and leaves the roadmap to its link", () => {
    const { container } = renderWithRouter({
      ui: (
        <IntlProvider locale={I18N.DEFAULT_LOCALE} messages={getTestMessages(I18N.DEFAULT_LOCALE)} timeZone="UTC">
          <CliStack />
        </IntlProvider>
      ),
    })
    const [shown, copy] = [...container.querySelectorAll(".animate-marquee > div")]
    const names = [...present(shown?.querySelectorAll("span:not([aria-hidden])"))].map(({ textContent }) => textContent)
    const later = cliLaterGroups().flatMap(({ answers }) => answers.map((answer) => label(answer)))

    expect(screen.getByText(section.stack.cli)).toBeVisible()

    for (const choice of [CHOICE.FRAMEWORK, CHOICE_GROUP.EXTRAS]) {
      const [firstGenerated] = cliGeneratedAnswers(choice)

      expect(names).toContain(label(present(firstGenerated)))
    }

    expect(names).not.toContain(label([CHOICE.AUTH, NONE]))
    expect(later.length).toBeGreaterThan(0)
    expect(names.filter((name) => later.includes(name))).toStrictEqual([])
    expect(shown).not.toHaveAttribute("aria-hidden")
    expect(copy).toHaveAttribute("aria-hidden", "true")
    expect(screen.getByRole("link", { name: section.stack.roadmapLink })).toHaveAttribute("href", ROUTES.DOCS.PROJECT.ROADMAP)
  })
})
