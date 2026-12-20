import type { JSX } from "react"

import defaultMdxComponents from "@fumadocs/base-ui/mdx"
import { PLATFORM } from "@saasyland/stack/api"
import { CREDENTIALS_STORE } from "@saasyland/stack/cli"
import { adminAc } from "better-auth/plugins/admin/access"
import { IntlProvider } from "use-intl/react"

import { APP_STATEMENTS } from "~/src/integrations/better-auth/auth.access"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { LICENSE_TIERS } from "~/src/modules/license/license.constants"

import { useLoadedEntry } from "~/src/hooks/use-loaded-entry"
import { useNamespaceMessages } from "~/src/hooks/use-namespace-messages"

import { CLI_COMMAND, CLI_PACKAGE_SPEC, PACKAGE_MANAGERS } from "~/src/data/cli"
import { MOVED_PAGES } from "~/src/data/moved-pages"

import {
  type Row,
  flowFeature,
  flowRows,
  glossaryRows,
  groupRows,
  lintExceptionRow,
  movedPageRow,
  rowNamespaces,
  sentenceEndingRow,
  tierFeatureRows,
} from "~/src/lib/repository-tables"

import { CellValue } from "~/src/presentation/components/custom/repository-fact/cell-value"
import { RepositoryTableBody } from "~/src/presentation/components/custom/repository-fact/repository-table-body"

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
  coveredFlowTable: flowRows(({ covered }) =>
    covered.map(
      ([id, feature, outcome, tests]) => [flowFeature(feature), id, { text: outcome }, { text: tests.join(LINE_SEPARATOR) }] as const,
    ),
  ),
  flowFeatureTable: flowRows(({ features }) =>
    features.map(([feature, flows, covered, missing, toBuild]) => [flowFeature(feature), flows, covered, missing, toBuild] as const),
  ),
  formsOfAddress: I18N.SUPPORTED_LOCALES.filter((locale) => locale !== I18N.DEFAULT_LOCALE).map((locale) => {
    const { clauseOpeners, form, never, neverEndingSentence, neverInsideSentence, neverStartingClause } =
      toolingTables.formsOfAddress[locale]

    return [locale, form, never, neverInsideSentence, neverEndingSentence, neverStartingClause, clauseOpeners] as const
  }),
  germanNames: glossaryRows("germanNames"),
  germanPhrases: glossaryRows("germanPhrases"),
  germanTerms: glossaryRows("germanTerms"),
  lintExceptions: toolingTables.lintPrintedCriteria.flatMap((criterion) =>
    toolingTables.lintExceptions.filter((exception) => exception.criterion === criterion).map((exception) => lintExceptionRow(exception)),
  ),
  missingFlowGaps: flowRows(({ missing }) =>
    missing.map(([, feature, outcome, reason]) => [flowFeature(feature), { text: outcome }, { text: reason }] as const),
  ),
  missingFlowTable: flowRows(({ missing }) =>
    missing.map(
      ([id, feature, outcome, reason, tests]) =>
        [flowFeature(feature), id, { text: outcome }, { text: reason }, { text: tests.join(LINE_SEPARATOR) }] as const,
    ),
  ),
  moduleUseCases: moduleTables.modules,
  movedPages: MOVED_PAGES.map((page) => movedPageRow(page)),
  noBreakSpaces: I18N.SUPPORTED_LOCALES.map((locale) => {
    const { after, before } = toolingTables.noBreakSpaces[locale]

    return [locale, before, after] as const
  }),
  permissionChecks: moduleTables.permissions,
  polishNames: glossaryRows("polishNames"),
  polishPhrases: glossaryRows("polishPhrases"),
  polishTerms: glossaryRows("polishTerms"),
  seededAccounts,
  sentenceEndings: toolingTables.sentenceEndings.map((row) => sentenceEndingRow(row)),
  skillSources: toolingTables.skillSources,
  sonarTypeAwareRules,
  tierFeatures: LICENSE_TIERS.flatMap((tier) => tierFeatureRows(tier)),
  toBuildFlowGaps: flowRows(({ toBuild }) =>
    toBuild.map(([, feature, outcome, reason]) => [flowFeature(feature), { text: outcome }, { text: reason }] as const),
  ),
  toBuildFlowTable: flowRows(({ toBuild }) =>
    toBuild.map(([id, feature, outcome, reason]) => [flowFeature(feature), id, { text: outcome }, { text: reason }] as const),
  ),
  versionConnectors: I18N.SUPPORTED_LOCALES.map((locale) => [locale, toolingTables.versionConnectors[locale]] as const),
  workerBindings: workerTables.bindings,
  workerVariables: workerTables.variables,
} satisfies Record<string, readonly Row[] | (() => Promise<readonly Row[]>)>

const loadedTables = new Map<string, Promise<readonly Row[]>>()

interface RepositoryTableProps {
  readonly columns: readonly string[]
  readonly grouped?: boolean
  readonly name: keyof typeof TABLES
}

export const RepositoryTable = ({ columns, grouped = false, name }: RepositoryTableProps): JSX.Element => {
  const rows = useLoadedEntry<readonly Row[]>({ cache: loadedTables, entry: TABLES[name], name })
  const messages = useNamespaceMessages(rowNamespaces(rows))
  const locale = getCurrentLocale()

  const head = (
    <thead>
      <tr>
        {columns.map((column) => (
          <th key={column}>{column}</th>
        ))}
      </tr>
    </thead>
  )

  if (grouped) {
    return (
      <IntlProvider locale={locale} messages={messages}>
        {groupRows(rows).map(({ heading, rows: groupedRows }) => (
          <defaultMdxComponents.table key={JSON.stringify(heading)}>
            <caption className="caption-top pb-2 text-left font-medium text-fd-foreground">
              <CellValue value={heading} />
            </caption>
            {head}
            <RepositoryTableBody rows={groupedRows} />
          </defaultMdxComponents.table>
        ))}
      </IntlProvider>
    )
  }

  return (
    <IntlProvider locale={locale} messages={messages}>
      <defaultMdxComponents.table>
        {head}
        <RepositoryTableBody rows={rows} />
      </defaultMdxComponents.table>
    </IntlProvider>
  )
}
