import { type ReactNode, Suspense } from "react"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, cleanup, render, screen, within } from "@testing-library/react"
import { type Messages, createTranslator } from "use-intl"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { FLOWS } from "~/src/platform/flow-inventory"
import { LINT_CRITERION, LINT_EXCEPTIONS, LINT_PRINTED_CRITERIA } from "~/src/platform/lint/exceptions"
import { present } from "~/src/platform/testing/lib/present"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"

import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { LICENSE_TIERS } from "~/src/modules/license/license.constants"

import { TIER_FEATURES } from "~/src/data/license"
import { COURSE_PLATFORM_VALUES } from "~/src/data/marketing"

import { tableRows } from "~/src/presentation/components/custom/repository-fact/__test__/fixtures/repository-table"
import { RepositoryTable } from "~/src/presentation/components/custom/repository-fact/repository-table"

import { FLOW_FEATURE, FLOW_STATUS } from "~/e2e/data/flows"

const LABEL_NAMESPACES = ["components.custom.pricing", "flow-features", "lint-exceptions"]

const page = vi.hoisted(() => ({ locale: "" }))

vi.mock(import("~/src/integrations/use-intl/i18n.utils"), async (importOriginal) => ({
  ...(await importOriginal()),
  getCurrentLocale: () => I18N.SUPPORTED_LOCALES.find((locale) => locale === page.locale) ?? I18N.DEFAULT_LOCALE,
}))

const LAZY_TABLE_MODULES = Promise.all([import("~/.source/repository-facts/flows"), import("~/.source/repository-facts/glossary")])

const renderTranslated = async ({ children, locale }: { readonly children: ReactNode; readonly locale: SupportedLocale }) => {
  page.locale = locale
  const queryClient = new QueryClient()
  await preloadNamespaces({ locale, namespaces: LABEL_NAMESPACES, queryClient })
  await act(async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <IntlProvider locale={locale} timeZone="UTC">
          <Suspense>{children}</Suspense>
        </IntlProvider>
      </QueryClientProvider>,
    )
    await LAZY_TABLE_MODULES
  })
}

const translator = (locale: SupportedLocale) => createTranslator<Messages>({ locale, messages: getTestMessages(locale) })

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
  it("counts every feature's flows by status, formatted for the page locale", async () => {
    const t = translator("pl-PL")
    await renderTranslated({
      children: <RepositoryTable columns={["Obszar", "Przepływy", "Pokryte", "Brakujące", "Do zbudowania"]} name="flowFeatureTable" />,
      locale: "pl-PL",
    })

    expect(tableRows().slice(1)).toStrictEqual(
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

  it("lists each covered flow under its feature with the spec and title of every test that proves it, one test a line", async () => {
    await renderTranslated({
      children: <RepositoryTable columns={["Flow", "Outcome", "Tests"]} grouped name="coveredFlowTable" />,
      locale: "en-US",
    })

    const rows = groupedRows()

    expect(rows).toHaveLength(FLOWS.filter(({ status }) => status === FLOW_STATUS.COVERED).length)
    expect(rows.map((row) => statusOf(row))).toStrictEqual(rows.map(() => FLOW_STATUS.COVERED))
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

  it("lists each missing flow under its feature with what is missing and the tests or journey step that do part of it", async () => {
    await renderTranslated({
      children: <RepositoryTable columns={["Flow", "Outcome", "Missing", "Partly done by"]} grouped name="missingFlowTable" />,
      locale: "en-US",
    })

    const rows = groupedRows()

    expect(rows).toHaveLength(FLOWS.filter(({ status }) => status === FLOW_STATUS.MISSING).length)
    expect(rows.map((row) => statusOf(row))).toStrictEqual(rows.map(() => FLOW_STATUS.MISSING))
    expect(rows).toContainEqual([
      "cli-init-project",
      expect.any(String),
      expect.stringMatching(/^The published CLI writes a project only from a bundle whose digest equals the one its release pinned/u),
      "",
    ])
    expect(captionOf("cli-init-project")).toBe(translator("en-US")(`flow-features.${FLOW_FEATURE.CLI_API}`))
  })

  it("lists each flow still to build under its feature with the reason it cannot be tested yet", async () => {
    await renderTranslated({
      children: <RepositoryTable columns={["Flow", "Outcome", "Why"]} grouped name="toBuildFlowTable" />,
      locale: "en-US",
    })

    const rows = groupedRows()

    expect(rows).toHaveLength(FLOWS.filter(({ status }) => status === FLOW_STATUS.TO_BUILD).length)
    expect(rows.map((row) => statusOf(row))).toStrictEqual(rows.map(() => FLOW_STATUS.TO_BUILD))
  })

  it("sets an identifier in code that never wraps, a value of several words in code that wraps between them, and prose and tests as plain text", async () => {
    await renderTranslated({
      children: <RepositoryTable columns={["Flow", "Outcome", "Tests"]} grouped name="coveredFlowTable" />,
      locale: "en-US",
    })

    const [id, outcome, tests] = within(screen.getByRole("row", { name: /^admin-impersonate /u })).getAllByRole("cell")

    expect(id?.querySelector("code")).toHaveClass("whitespace-nowrap")
    expect(outcome?.querySelector("code")).toBeNull()
    expect(tests?.querySelector("code")).toBeNull()

    cleanup()

    await renderTranslated({ children: <RepositoryTable columns={["English", "Polish", "Never"]} name="polishTerms" />, locale: "en-US" })

    expect(screen.getByText("admin console")).not.toHaveClass("whitespace-nowrap")
  })

  it.each([
    { columns: ["Przepływ", "Czego brakuje"], name: "missingFlowGaps", status: FLOW_STATUS.MISSING },
    { columns: ["Przepływ", "Dlaczego"], name: "toBuildFlowGaps", status: FLOW_STATUS.TO_BUILD },
  ] as const)(
    "groups the $name of the roadmap by feature, one captioned table per feature with each flow's outcome and reason",
    async ({ columns, name, status }) => {
      const t = translator("pl-PL")
      await renderTranslated({ children: <RepositoryTable columns={columns} grouped name={name} />, locale: "pl-PL" })

      const flows = FLOWS.filter((flow) => flow.status === status)
      const features = Object.values(FLOW_FEATURE).filter((feature) => flows.some((flow) => flow.feature === feature))
      const tables = screen.getAllByRole("table")
      const [firstTable] = tables

      expect(tables.map((table) => table.querySelector("caption")?.textContent)).toStrictEqual(
        features.map((feature) => t(`flow-features.${feature}`)),
      )
      expect(
        tables.map((table) =>
          within(table)
            .getAllByRole("row")
            .slice(1)
            .map((row) => within(row).getAllByRole("cell").length),
        ),
      ).toStrictEqual(features.map((feature) => flows.filter((flow) => flow.feature === feature).map(() => columns.length)))
      expect(
        within(present(firstTable))
          .getAllByRole("columnheader")
          .map((header) => header.textContent),
      ).toStrictEqual(columns)
    },
  )
})

describe("the roadmap tables", () => {
  it.each(["en-US", "pl-PL"] as const)(
    "lists every tier's features in %s, available first and then arriving, as its pricing card does",
    async (locale) => {
      const t = translator(locale)
      await renderTranslated({ children: <RepositoryTable columns={["Tier", "Feature", "Status"]} name="tierFeatures" />, locale })

      const rows = tableRows().slice(1)

      expect(rows).toHaveLength(Object.values(TIER_FEATURES).flat().length)
      expect(rows.slice(0, TIER_FEATURES.core.length).map(([tier]) => tier)).toStrictEqual(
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
        const statuses = rows
          .filter(([name]) => name === t(`components.custom.pricing.tiers.${tier}.name`))
          .map(([_tier, _feature, status]) => status)

        expect(statuses).toStrictEqual([
          ...statuses.filter((status) => status === available),
          ...statuses.filter((status) => status === arriving),
        ])
      }
    },
  )
})

describe("the lint exceptions table", () => {
  it("prints only the exceptions that stay, never a rule the code does not follow yet", async () => {
    const t = translator("en-US")
    await renderTranslated({
      children: <RepositoryTable columns={["Rule", "Files", "Setting", "Why"]} grouped name="lintExceptions" />,
      locale: "en-US",
    })

    const captions = screen.getAllByRole("table").map((table) => table.querySelector("caption")?.textContent)
    const rules = groupedRows().map(([rule]) => rule)

    expect(captions).not.toContain(t("lint-exceptions.criteria.pending"))
    expect(captions).toStrictEqual(LINT_PRINTED_CRITERIA.map((criterion) => t(`lint-exceptions.criteria.${criterion}`)))
    expect(rules).toHaveLength(LINT_EXCEPTIONS.filter(({ criterion }) => criterion !== LINT_CRITERION.PENDING).length)
  })
})
