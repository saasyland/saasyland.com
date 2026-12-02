import type { ReactNode } from "react"

import { API, ARCHITECTURE, AUTH, BILLING, CHOICE, CHOICE_GROUP, DEPLOYMENT, STACK_CHOICES, STACK_EXTRAS } from "@saasyland/stack"
import { TESTED_STACK, TESTED_STACKS } from "@saasyland/stack/cli"
import { cleanup, render, screen, within } from "@testing-library/react"
import { type Messages, createTranslator } from "use-intl"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { LICENSE_TIERS } from "~/src/modules/license/license.constants"

import { TIER_FEATURES } from "~/src/data/license"
import { COURSE_PLATFORM_VALUES } from "~/src/data/marketing"

import { REPOSITORY_FACTS } from "~/src/lib/repository-facts"

import { tableRows } from "~/src/presentation/components/custom/__test__/fixtures/repository-table"
import { RepositoryTable } from "~/src/presentation/components/custom/repository-fact"

import { FLOW_FEATURE, FLOW_STATUS } from "~/e2e/data/flows"
import { FLOWS } from "~/scripts/check-flows"

const renderTranslated = (locale: SupportedLocale, children: ReactNode) =>
  render(
    <IntlProvider locale={locale} messages={getTestMessages(locale)} timeZone="UTC">
      {children}
    </IntlProvider>,
  )

const translator = (locale: SupportedLocale) => createTranslator<Messages>({ locale, messages: getTestMessages(locale) })

const answerOf = (locale: SupportedLocale, choiceId: string, optionId: string): string => {
  const t = translator(locale)

  return t("stack.repository-facts.answer", { option: t(`stack.${choiceId}.options.${optionId}`), question: t(`stack.${choiceId}.label`) })
}

const englishAnswer = (choiceId: string, optionId: string): string => answerOf("en-US", choiceId, optionId)

const statusOf = ([id]: readonly (string | null)[]) => FLOWS.find((flow) => flow.id === id)?.status

const groupedRows = (): (string | null)[][] =>
  screen.getAllByRole("table").flatMap((table) =>
    within(table)
      .getAllByRole("row")
      .slice(1)
      .map((row) =>
        within(row)
          .getAllByRole("cell")
          .map((cell) => cell.textContent),
      ),
  )

const captionOf = (flowId: string): string | null | undefined =>
  screen
    .getByRole("row", { name: new RegExp(`^${flowId} `, "u") })
    .closest("table")
    ?.querySelector("caption")?.textContent

describe("the flow inventory", () => {
  it("counts every feature's flows by status, formatted for the page locale", () => {
    const t = translator("pl-PL")
    renderTranslated(
      "pl-PL",
      <RepositoryTable columns={["Obszar", "Przepływy", "Pokryte", "Brakujące", "Do zbudowania"]} name="flowFeatureTable" />,
    )

    expect(tableRows().slice(1)).toEqual(
      Object.values(FLOW_FEATURE).map((feature) => {
        const flows = FLOWS.filter((flow) => flow.feature === feature)
        const count = (status: string): string => String(flows.filter((flow) => flow.status === status).length)

        return [
          t(`flow-features.${feature}`),
          String(flows.length),
          count(FLOW_STATUS.COVERED),
          count(FLOW_STATUS.MISSING),
          count(FLOW_STATUS.TO_BUILD),
        ]
      }),
    )
  })

  it("lists each covered flow under its feature with the spec and title of every test that proves it, one test a line", () => {
    renderTranslated("en-US", <RepositoryTable columns={["Flow", "Outcome", "Tests"]} grouped name="coveredFlowTable" />)

    const rows = groupedRows()
    expect(rows).toHaveLength(FLOWS.filter(({ status }) => status === FLOW_STATUS.COVERED).length)
    expect(rows.map((row) => statusOf(row))).toEqual(rows.map(() => FLOW_STATUS.COVERED))
    expect(rows).toContainEqual([
      "admin-impersonate",
      expect.stringMatching(/^The admin impersonates a customer/u),
      [
        "admin-users.spec.ts › admin impersonates a customer and stops impersonating",
        "admin-users.spec.ts › stopping an impersonation waits for the session read in flight, and the admin stays signed in",
      ].join("\n"),
    ])
    expect(captionOf("admin-impersonate")).toBe(translator("en-US")(`flow-features.${FLOW_FEATURE.ADMIN_USERS}`))
  })

  it("lists each missing flow under its feature with what is missing and the tests or journey step that do part of it", () => {
    renderTranslated(
      "en-US",
      <RepositoryTable columns={["Flow", "Outcome", "Missing", "Partly done by"]} grouped name="missingFlowTable" />,
    )

    const rows = groupedRows()
    expect(rows).toHaveLength(FLOWS.filter(({ status }) => status === FLOW_STATUS.MISSING).length)
    expect(rows.map((row) => statusOf(row))).toEqual(rows.map(() => FLOW_STATUS.MISSING))
    expect(rows).toContainEqual([
      "hsts",
      expect.any(String),
      expect.stringMatching(/^The browser suite reaches the local Worker over HTTP only/u),
      "",
    ])
    expect(captionOf("hsts")).toBe(translator("en-US")(`flow-features.${FLOW_FEATURE.SECURITY}`))
  })

  it("lists each flow still to build under its feature with the reason it cannot be tested yet", () => {
    renderTranslated("en-US", <RepositoryTable columns={["Flow", "Outcome", "Why"]} grouped name="toBuildFlowTable" />)

    const rows = groupedRows()
    expect(rows).toHaveLength(FLOWS.filter(({ status }) => status === FLOW_STATUS.TO_BUILD).length)
    expect(rows.map((row) => statusOf(row))).toEqual(rows.map(() => FLOW_STATUS.TO_BUILD))
  })

  it("sets an identifier in code that never wraps, a value of several words in code that wraps between them, and prose and tests as plain text", () => {
    renderTranslated("en-US", <RepositoryTable columns={["Flow", "Outcome", "Tests"]} grouped name="coveredFlowTable" />)

    const [id, outcome, tests] = within(screen.getByRole("row", { name: /^admin-impersonate /u })).getAllByRole("cell")
    expect(id?.querySelector("code")).toHaveClass("whitespace-nowrap")
    expect(outcome?.querySelector("code")).toBeNull()
    expect(tests?.querySelector("code")).toBeNull()
    cleanup()

    renderTranslated("en-US", <RepositoryTable columns={["English", "Polish", "Never"]} name="polishTerms" />)
    expect(screen.getByText("admin console")).not.toHaveClass("whitespace-nowrap")
  })

  it.each([
    { columns: ["Przepływ", "Czego brakuje"], name: "missingFlowGaps", status: FLOW_STATUS.MISSING },
    { columns: ["Przepływ", "Dlaczego"], name: "toBuildFlowGaps", status: FLOW_STATUS.TO_BUILD },
  ] as const)(
    "groups the $name of the roadmap by feature, one captioned table per feature with each flow's outcome and reason",
    ({ columns, name, status }) => {
      const t = translator("pl-PL")
      renderTranslated("pl-PL", <RepositoryTable columns={columns} grouped name={name} />)

      const flows = FLOWS.filter((flow) => flow.status === status)
      const features = Object.values(FLOW_FEATURE).filter((feature) => flows.some((flow) => flow.feature === feature))
      const tables = screen.getAllByRole("table")
      expect(tables.map((table) => table.querySelector("caption")?.textContent)).toEqual(
        features.map((feature) => t(`flow-features.${feature}`)),
      )
      expect(
        tables.map((table) =>
          within(table)
            .getAllByRole("row")
            .slice(1)
            .map((row) => within(row).getAllByRole("cell").length),
        ),
      ).toEqual(features.map((feature) => flows.filter((flow) => flow.feature === feature).map(() => columns.length)))
      expect(
        within(tables[0] ?? document.body)
          .getAllByRole("columnheader")
          .map((header) => header.textContent),
      ).toEqual(columns)
    },
  )
})

describe("the roadmap tables", () => {
  it.each(["en-US", "pl-PL"] as const)(
    "lists every option of the stack in %s under its question, with its status and the answers it does not go with",
    (locale) => {
      const t = translator(locale)
      renderTranslated(
        locale,
        <RepositoryTable columns={["Option", "Status", "Not yet with", "Not applicable with"]} grouped name="cliOptions" stacked />,
      )

      const captions = screen.getAllByRole("table").map((table) => table.querySelector("caption")?.textContent)
      expect(captions).toStrictEqual([
        ...STACK_CHOICES.map((choice) => t(`stack.${choice.id}.label`)),
        t(`stack.${CHOICE_GROUP.EXTRAS}.label`),
      ])
      expect(groupedRows()).toHaveLength(
        STACK_CHOICES.reduce<number>((count, choice) => count + choice.options.length, STACK_EXTRAS.length),
      )
    },
  )

  it("names each answer an option is not generated with yet, or never goes with, by its question and option", () => {
    const t = translator("en-US")
    renderTranslated(
      "en-US",
      <RepositoryTable columns={["Option", "Status", "Not yet with", "Not applicable with"]} grouped name="cliOptions" stacked />,
    )

    const clouds = [t("stack.deployment.options.cloudflare"), t("stack.deployment.options.vercel")]
    const denoRuledOutBy = t("stack.repository-facts.answer", {
      option: new Intl.ListFormat("en-US").format(clouds),
      question: t("stack.deployment.label"),
    })
    const rows = groupedRows()
    expect(rows).toContainEqual([
      t("stack.orm.options.prisma"),
      t("components.custom.pricing.status.available"),
      englishAnswer(CHOICE.DEPLOYMENT, DEPLOYMENT.SELF),
      "",
    ])
    expect(rows).toContainEqual([
      t("stack.billing.options.stripe"),
      t("components.custom.pricing.status.available"),
      "",
      englishAnswer(CHOICE.AUTH, AUTH.NONE),
    ])
    expect(rows).toContainEqual([t("stack.billing.options.none"), t("components.custom.pricing.status.available"), "", ""])
    expect(rows).toContainEqual([t("stack.runtime.options.deno"), t("components.custom.pricing.status.planned"), "", denoRuledOutBy])
    expect(rows).toContainEqual([
      t("stack.extras.options.courses"),
      t("components.custom.pricing.status.arriving"),
      "",
      englishAnswer(CHOICE.BILLING, BILLING.NONE),
    ])
  })

  it.each(["en-US", "pl-PL"] as const)("lists every stack CI tests in %s under the runs that test it, with its answers", (locale) => {
    const t = translator(locale)
    renderTranslated(locale, <RepositoryTable columns={["Stack", "Answers"]} grouped name="cliTestedStacks" />)

    const stacks = Object.values(TESTED_STACKS)
    const schedules = [...new Set(stacks.map(({ schedule }) => schedule))]
    expect(screen.getAllByRole("table").map((table) => table.querySelector("caption")?.textContent)).toStrictEqual(
      schedules.map((schedule) => t(`stack.repository-facts.schedules.${schedule}`)),
    )
    expect(groupedRows().map(([id]) => id)).toStrictEqual(
      schedules.flatMap((schedule) => stacks.filter((stack) => stack.schedule === schedule).map(({ id }) => id)),
    )
    expect(groupedRows()).toContainEqual([
      TESTED_STACK.SPLIT,
      new Intl.ListFormat(locale).format([
        answerOf(locale, CHOICE.ARCHITECTURE, ARCHITECTURE.SPLIT),
        answerOf(locale, CHOICE.API, API.HONO),
      ]),
    ])
  })

  it.each(["en-US", "pl-PL"] as const)(
    "lists every tier's features in %s, available first and then arriving, as its pricing card does",
    (locale) => {
      const t = translator(locale)
      renderTranslated(locale, <RepositoryTable columns={["Tier", "Feature", "Status"]} name="tierFeatures" />)

      const rows = tableRows().slice(1)
      expect(rows).toHaveLength(Object.values(TIER_FEATURES).flat().length)
      expect(rows.slice(0, TIER_FEATURES.core.length).map(([tier]) => tier)).toEqual(
        TIER_FEATURES.core.map(() => t("components.custom.pricing.tiers.core.name")),
      )
      expect(rows).toContainEqual([
        t("components.custom.pricing.tiers.agency.name"),
        t("components.custom.pricing.tiers.agency.features.seats", COURSE_PLATFORM_VALUES),
        t("components.custom.pricing.status.arriving"),
      ])
      expect(rows).toContainEqual([
        t("components.custom.pricing.tiers.core.name"),
        t("components.custom.pricing.tiers.core.features.tests", { coverageThreshold: REPOSITORY_FACTS.coverageThreshold }),
        t("components.custom.pricing.status.available"),
      ])
      const available = t("components.custom.pricing.status.available")
      const arriving = t("components.custom.pricing.status.arriving")
      for (const tier of LICENSE_TIERS) {
        const statuses = rows.filter(([name]) => name === t(`components.custom.pricing.tiers.${tier}.name`)).map((row) => row.at(-1))
        expect(statuses).toEqual([
          ...statuses.filter((status) => status === available),
          ...statuses.filter((status) => status === arriving),
        ])
      }
    },
  )
})
