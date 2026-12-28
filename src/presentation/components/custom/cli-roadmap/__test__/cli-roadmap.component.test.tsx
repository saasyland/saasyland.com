import type { ReactNode } from "react"

import { BILLING, CHOICE, CHOICE_GROUP, DEPLOYMENT, EXTRA, ORM, type Stack } from "@saasyland/stack"
import { render, screen } from "@testing-library/react"
import { type Messages, createTranslator } from "use-intl"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { CLI } from "~/src/modules/_core/constants/cli"

import { cliArrivingPairs, cliDependencies } from "~/src/lib/cli/cli"

import { CliRoadmapLater } from "~/src/presentation/components/custom/cli-roadmap/cli-roadmap-later"
import { CliRoadmapNext } from "~/src/presentation/components/custom/cli-roadmap/cli-roadmap-next"
import { CliRoadmapNotes } from "~/src/presentation/components/custom/cli-roadmap/cli-roadmap-notes"
import { CliRoadmapToday } from "~/src/presentation/components/custom/cli-roadmap/cli-roadmap-today"
import { CliRoadmapWorkingOn } from "~/src/presentation/components/custom/cli-roadmap/cli-roadmap-working-on"

vi.mock(import("~/src/lib/cli/cli"), async (importOriginal) => {
  const cli = await importOriginal()

  return {
    ...cli,
    cliArrivingPairs: vi.fn<typeof cli.cliArrivingPairs>(cli.cliArrivingPairs),
    cliDependencies: vi.fn<typeof cli.cliDependencies>(cli.cliDependencies),
  }
})

const LOCALES = [I18N.SUPPORTED_LOCALE.EN_US, I18N.SUPPORTED_LOCALE.PL_PL, I18N.SUPPORTED_LOCALE.JA_JP] as const

const renderTranslated = ({ children, locale }: { readonly children: ReactNode; readonly locale: I18n["locale"] }) =>
  render(
    <IntlProvider locale={locale} messages={getTestMessages(locale)} timeZone={I18N.DEFAULT_TIMEZONE}>
      {children}
    </IntlProvider>,
  )

const copyOf = (locale: I18n["locale"]) => {
  const t = createTranslator<Messages>({ locale, messages: getTestMessages(locale) })
  const name = ([choiceId, optionId]: Stack["answer"]): string =>
    t("stack.phrases.name", {
      label: t.has(`stack.${choiceId}.options.${optionId}`) ? t(`stack.${choiceId}.options.${optionId}`) : optionId,
      option: optionId,
    })
  const question = (choiceId: string): string => t(`stack.${choiceId}.label`)
  const both = (items: readonly string[]): string => new Intl.ListFormat(locale).format(items)
  const either = (items: readonly string[]): string => new Intl.ListFormat(locale, { type: "disjunction" }).format(items)
  const pair = both([name([CHOICE.DEPLOYMENT, DEPLOYMENT.SELF]), name([CHOICE.ORM, ORM.PRISMA])])

  return { both, either, name, pair, question, t }
}

describe("the CLI section of the roadmap", () => {
  it.each(LOCALES)("lists in %s each question with the answers the CLI generates today", (locale) => {
    const { either, name, t } = copyOf(locale)
    const { container } = renderTranslated({ children: <CliRoadmapToday />, locale })

    const items = screen.getAllByRole("listitem").map((item) => item.textContent)
    const billing = either([BILLING.POLAR, BILLING.STRIPE, BILLING.NONE].map((optionId) => name([CHOICE.BILLING, optionId])))

    expect(items).toContain(t.markup("stack.repository-facts.roadmap.today.billing", { b: (chunks) => chunks, billing }))
    expect(screen.getAllByRole("listitem")[0]?.querySelector("strong")).not.toBeNull()
    expect(container.textContent).not.toContain("stack.")
  })

  it.each(LOCALES)("says in %s which answers do not work together yet and which need another answer", (locale) => {
    const { both, name, pair, question, t } = copyOf(locale)
    renderTranslated({ children: <CliRoadmapNotes />, locale })

    const requirement = t("stack.phrases.requirement", { choice: CHOICE.AUTH, question: question(CHOICE.AUTH) })
    const billing = t("stack.phrases.topic", { choice: CHOICE.BILLING, question: question(CHOICE.BILLING) })
    const subjects = both([billing, name([CHOICE_GROUP.EXTRAS, EXTRA.REALTIME])])
    const needs = t("stack.repository-facts.roadmap.needs", { count: 2, requirement, subjects })
    const notYet = t("stack.repository-facts.roadmap.notYet", { answers: pair })

    expect(screen.getByRole("paragraph")).toHaveTextContent(
      t("stack.repository-facts.roadmap.notes", { sentences: [notYet, needs].join(" ") }),
    )
  })

  it("has no notes once every answer works with every other", () => {
    vi.mocked(cliArrivingPairs).mockReturnValueOnce([])
    vi.mocked(cliDependencies).mockReturnValueOnce([])
    const { container } = renderTranslated({ children: <CliRoadmapNotes />, locale: I18N.SUPPORTED_LOCALE.EN_US })

    expect(container).toBeEmptyDOMElement()
  })

  it.each(LOCALES)("lists in %s what comes next, in order, starting with the combinations not generated yet", (locale) => {
    const { either, name, pair, question, t } = copyOf(locale)
    renderTranslated({ children: <CliRoadmapNext />, locale })

    const requirement = (choiceId: string): string => t("stack.phrases.requirement", { choice: choiceId, question: question(choiceId) })
    const leftOut = either([requirement(CHOICE.EMAIL), requirement(CHOICE.CONTENT)])

    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toStrictEqual([
      t("stack.repository-facts.roadmap.together", { answers: pair }),
      name([CHOICE.DATABASE, CLI.UPCOMING_OPTION.MONGODB]),
      name([CHOICE_GROUP.EXTRAS, EXTRA.COURSES]),
      t("stack.repository-facts.roadmap.without", { requirements: leftOut }),
    ])
  })

  it.each(LOCALES)("names in %s every other option, grouped by kind", (locale) => {
    const { name, t } = copyOf(locale)
    renderTranslated({ children: <CliRoadmapLater />, locale })

    expect(screen.getByRole("paragraph")).toHaveTextContent(
      t("stack.repository-facts.roadmap.groups.hosting", { options: name([CHOICE.DEPLOYMENT, DEPLOYMENT.VERCEL]) }),
    )
  })

  it.each(LOCALES)("names in %s the combinations the CLI is being taught to generate", (locale) => {
    const { pair, t } = copyOf(locale)
    const { container } = renderTranslated({ children: <CliRoadmapWorkingOn />, locale })

    expect(container).toHaveTextContent(t("stack.repository-facts.roadmap.workingOn", { pairs: pair }))
  })
})
