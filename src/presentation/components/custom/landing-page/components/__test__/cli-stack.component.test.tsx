import { CHOICE, CHOICE_GROUP, NONE } from "@saasyland/stack"
import { cleanup, screen } from "@testing-library/react"
import { IntlProvider, type Messages, createTranslator } from "use-intl"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { renderWithRouter } from "~/src/platform/testing/lib/render"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { CLI_LATER_GROUP, cliGeneratedAnswers, cliLaterGroups } from "~/src/lib/cli"

import { CliStack } from "~/src/presentation/components/custom/landing-page/components/cli-stack"

import section from "~/messages/en-US/pages.landing.features.json"
import { ROUTES } from "~/src/routes"

const t = createTranslator<Messages>({ locale: I18N.DEFAULT_LOCALE, messages: getTestMessages(I18N.DEFAULT_LOCALE) })

const label = ([choiceId, optionId]: readonly [string, string]): string => t(`stack.${choiceId}.options.${optionId}`)

afterEach(() => {
  cleanup()
})

describe("the stack strip's row of what the CLI generates", () => {
  it("names what the templates generate today, then the frameworks on the roadmap, and links the roadmap", () => {
    const { container } = renderWithRouter(
      <IntlProvider locale={I18N.DEFAULT_LOCALE} messages={getTestMessages(I18N.DEFAULT_LOCALE)} timeZone="UTC">
        <CliStack />
      </IntlProvider>,
    )
    const [shown, copy] = [...container.querySelectorAll(".animate-marquee > div")]
    const names = [...(shown?.querySelectorAll("span:not([aria-hidden])") ?? [])].map(({ textContent }) => textContent)
    const roadmap = cliLaterGroups().find(({ group }) => group === CLI_LATER_GROUP.FRAMEWORKS)?.answers ?? []

    expect(screen.getByText(section.stack.cli)).toBeVisible()
    expect(names).toContain(label([CHOICE.FRAMEWORK, cliGeneratedAnswers(CHOICE.FRAMEWORK)[0]?.[1] ?? NONE]))
    expect(names).toContain(label([CHOICE_GROUP.EXTRAS, cliGeneratedAnswers(CHOICE_GROUP.EXTRAS)[0]?.[1] ?? NONE]))
    expect(names).not.toContain(label([CHOICE.AUTH, NONE]))
    expect(names.slice(names.indexOf(section.stack.roadmap) + 1)).toStrictEqual(roadmap.map((answer) => label(answer)))
    expect(roadmap.length).toBeGreaterThan(0)
    expect(shown).not.toHaveAttribute("aria-hidden")
    expect(copy).toHaveAttribute("aria-hidden", "true")
    expect(screen.getByRole("link", { name: section.stack.roadmapLink })).toHaveAttribute("href", ROUTES.DOCS.PROJECT.ROADMAP)
  })
})
