import { type JSX, use } from "react"

import defaultMdxComponents from "@fumadocs/base-ui/mdx"
import { PLATFORM } from "@saasyland/stack/api"
import { CREDENTIALS_STORE } from "@saasyland/stack/cli"
import { adminAc } from "better-auth/plugins/admin/access"

import type { LintException } from "~/src/platform/lint/exceptions"

import { APP_STATEMENTS } from "~/src/integrations/better-auth/auth.access"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { LICENSE_TIERS, type LicenseTier } from "~/src/modules/license/license.constants"

import { CLI_COMMAND, CLI_PACKAGE_SPEC, PACKAGE_MANAGERS } from "~/src/data/cli"
import { MOVED_PAGES } from "~/src/data/moved-pages"
import { FEATURE_STATUSES, type FeatureStatus } from "~/src/data/navigation.constants"

import { loadOnce } from "~/src/lib/load-once"
import { tierFeaturesWith } from "~/src/lib/tier-features"

import { TIER_FEATURE_VALUES } from "~/src/presentation/components/custom/pricing"
import { type Cell, CellValue, type Row } from "~/src/presentation/components/custom/repository-fact/cell-value"
import type { CellLabel } from "~/src/presentation/components/custom/repository-fact/cell-value-label"
import { RepositoryTableBody } from "~/src/presentation/components/custom/repository-fact/repository-table-body"
import { RepositoryTableHead } from "~/src/presentation/components/custom/repository-fact/repository-table-head"

import type { FlowTables } from "~/.source/repository-facts/flows"
import type { GlossaryTables } from "~/.source/repository-facts/glossary"
import {
  cliApiTables,
  commitEmojis,
  moduleTables,
  seededAccounts,
  sonarTypeAwareRules,
  toolingTables,
  workerTables,
} from "~/.source/repository-facts/tables"

const LINE_SEPARATOR = "\n"

const statusLabel = (status: FeatureStatus): CellLabel => ({
  label: `components.custom.pricing.status.${status}`,
})

const flowFeature = (feature: string): CellLabel => ({ label: `flow-features.${feature}` })

const tierFeatureRows = (tier: LicenseTier) =>
  FEATURE_STATUSES.flatMap((status) =>
    tierFeaturesWith({ status, tier }).map(
      ({ id }) =>
        [
          { label: `components.custom.pricing.tiers.${tier}.name` },
          { label: `components.custom.pricing.tiers.${tier}.features.${id}`, values: TIER_FEATURE_VALUES },
          statusLabel(status),
        ] as const,
    ),
  )

const lintExceptionRow = ({ criterion, options, reason, rule, scope }: LintException) =>
  [
    { label: `lint-exceptions.criteria.${criterion}` },
    rule,
    { label: `lint-exceptions.scopes.${scope}` },
    options?.map((option) => JSON.stringify(option)).join(", ") ?? "off",
    { label: `lint-exceptions.reasons.${reason}` },
  ] as const

const lintExceptionRows = toolingTables.lintPrintedCriteria.flatMap((criterion) =>
  toolingTables.lintExceptions.filter((exception) => exception.criterion === criterion).map((exception) => lintExceptionRow(exception)),
)

const TABLES = {
  adminStatements: Object.entries(adminAc.statements),
  appStatements: Object.entries(APP_STATEMENTS),
  cliApiEndpoints: cliApiTables.endpoints,
  cliApiErrors: cliApiTables.errors,
  cliBundleBuckets: cliApiTables.bundleBuckets,
  cliCredentialDirectories: [
    [PLATFORM.LINUX, CREDENTIALS_STORE.DIRECTORY.LINUX],
    [PLATFORM.MACOS, CREDENTIALS_STORE.DIRECTORY.MACOS],
    [PLATFORM.WINDOWS, CREDENTIALS_STORE.DIRECTORY.WINDOWS],
  ],
  cliRunners: PACKAGE_MANAGERS.map(({ exec, id }) => [id, `${exec} ${CLI_PACKAGE_SPEC} ${CLI_COMMAND.ACTIVATE}`] as const),
  commitTypes: Object.entries(commitEmojis),
  formsOfAddress: I18N.SUPPORTED_LOCALES.filter((locale) => locale !== I18N.DEFAULT_LOCALE).map((locale) => {
    const { clauseOpeners, form, never, neverEndingSentence, neverInsideSentence, neverStartingClause } =
      toolingTables.formsOfAddress[locale]

    return [locale, form, never, neverInsideSentence, neverEndingSentence, neverStartingClause, clauseOpeners] as const
  }),
  lintExceptions: lintExceptionRows,
  moduleUseCases: moduleTables.modules,
  movedPages: MOVED_PAGES.map(({ from, hash, to }) => [from, hash === undefined ? to : `${to}#${hash}`] as const),
  noBreakSpaces: I18N.SUPPORTED_LOCALES.map((locale) => {
    const { after, before } = toolingTables.noBreakSpaces[locale]

    return [locale, before, after] as const
  }),
  permissionChecks: moduleTables.permissions,
  seededAccounts,
  sentenceEndings: toolingTables.sentenceEndings.map(
    ({ endings, locales }) =>
      [
        I18N.SUPPORTED_LOCALES.filter((locale) => locales.some((included) => included === locale)),
        endings.statement,
        endings.question,
        endings.exclamation,
      ] as const,
  ),
  skillSources: toolingTables.skillSources,
  sonarTypeAwareRules,
  tierFeatures: LICENSE_TIERS.flatMap((tier) => tierFeatureRows(tier)),
  versionConnectors: I18N.SUPPORTED_LOCALES.map((locale) => [locale, toolingTables.versionConnectors[locale]] as const),
  workerBindings: workerTables.bindings,
  workerVariables: workerTables.variables,
} satisfies Record<string, readonly Row[]>

const flowRows =
  <TRow extends Row>(rows: (tables: FlowTables) => readonly TRow[]) =>
  async (): Promise<readonly TRow[]> => {
    const { flowTables } = await import("~/.source/repository-facts/flows")

    return rows(flowTables)
  }

const glossaryRows = (table: keyof GlossaryTables) => async (): Promise<readonly Row[]> => {
  const { glossaryTables } = await import("~/.source/repository-facts/glossary")

  return glossaryTables[table]
}

const LAZY_TABLES = {
  coveredFlowTable: flowRows(({ covered }) =>
    covered.map(
      ([id, feature, outcome, tests]) => [flowFeature(feature), id, { text: outcome }, { text: tests.join(LINE_SEPARATOR) }] as const,
    ),
  ),
  flowFeatureTable: flowRows(({ features }) =>
    features.map(([feature, flows, covered, missing, toBuild]) => [flowFeature(feature), flows, covered, missing, toBuild] as const),
  ),
  germanNames: glossaryRows("germanNames"),
  germanPhrases: glossaryRows("germanPhrases"),
  germanTerms: glossaryRows("germanTerms"),
  missingFlowGaps: flowRows(({ missing }) =>
    missing.map(([, feature, outcome, reason]) => [flowFeature(feature), { text: outcome }, { text: reason }] as const),
  ),
  missingFlowTable: flowRows(({ missing }) =>
    missing.map(
      ([id, feature, outcome, reason, tests]) =>
        [flowFeature(feature), id, { text: outcome }, { text: reason }, { text: tests.join(LINE_SEPARATOR) }] as const,
    ),
  ),
  polishNames: glossaryRows("polishNames"),
  polishPhrases: glossaryRows("polishPhrases"),
  polishTerms: glossaryRows("polishTerms"),
  toBuildFlowGaps: flowRows(({ toBuild }) =>
    toBuild.map(([, feature, outcome, reason]) => [flowFeature(feature), { text: outcome }, { text: reason }] as const),
  ),
  toBuildFlowTable: flowRows(({ toBuild }) =>
    toBuild.map(([id, feature, outcome, reason]) => [flowFeature(feature), id, { text: outcome }, { text: reason }] as const),
  ),
} satisfies Record<string, () => Promise<readonly Row[]>>

type TableName = keyof typeof TABLES | keyof typeof LAZY_TABLES

const loadedTables = new Map<string, Promise<readonly Row[]>>()

const isLazyTable = (name: TableName): name is keyof typeof LAZY_TABLES => Object.hasOwn(LAZY_TABLES, name)

const useTableRows = (name: TableName): readonly Row[] =>
  isLazyTable(name) ? use(loadOnce({ cache: loadedTables, load: LAZY_TABLES[name], name })) : TABLES[name]

const groupRows = (rows: readonly Row[]): readonly { readonly heading: Cell; readonly rows: readonly (readonly Cell[])[] }[] => {
  const groups = new Map<string, { readonly heading: Cell; readonly rows: (readonly Cell[])[] }>()

  for (const [heading, ...cells] of rows) {
    const key = JSON.stringify(heading)
    const group = groups.get(key) ?? { heading, rows: [] }
    group.rows.push(cells)
    groups.set(key, group)
  }

  return [...groups.values()]
}

export const RepositoryTable = ({
  columns,
  grouped = false,
  name,
}: {
  readonly columns: readonly string[]
  readonly grouped?: boolean
  readonly name: TableName
}): JSX.Element => {
  const rows = useTableRows(name)

  if (grouped) {
    return (
      <>
        {groupRows(rows).map(({ heading, rows: groupedRows }) => (
          <defaultMdxComponents.table key={JSON.stringify(heading)}>
            <caption className="caption-top pb-2 text-left font-medium text-fd-foreground">
              <CellValue value={heading} />
            </caption>
            <RepositoryTableHead columns={columns} />
            <RepositoryTableBody columns={columns} rows={groupedRows} />
          </defaultMdxComponents.table>
        ))}
      </>
    )
  }

  return (
    <defaultMdxComponents.table>
      <RepositoryTableHead columns={columns} />
      <RepositoryTableBody columns={columns} rows={rows} />
    </defaultMdxComponents.table>
  )
}
