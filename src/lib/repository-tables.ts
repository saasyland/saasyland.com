import type { TranslationValues } from "use-intl"

import type { LintException } from "~/src/platform/lint/exceptions"
import type { SentenceEndings } from "~/src/platform/translations/heading-punctuation"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type { LicenseTier } from "~/src/modules/license/license.constants"

import type { MovedPage } from "~/src/data/moved-pages"
import { FEATURE_STATUSES } from "~/src/data/navigation.constants"
import { TIER_FEATURE_VALUES } from "~/src/data/tier-feature-values"

import type { Fact } from "~/src/lib/repository-facts"
import { tierFeaturesWith } from "~/src/lib/tier-features"

import type { FlowTables } from "~/.source/repository-facts/flows"
import type { GlossaryTables } from "~/.source/repository-facts/glossary"

export interface CellLabel {
  readonly label: string
  readonly values?: TranslationValues
}

interface CellText {
  readonly text: string
}

export type Cell = CellLabel | CellText | Fact

export type Row = readonly [Cell, ...Cell[]]

interface RowGroup {
  readonly heading: Cell
  readonly rows: readonly (readonly Cell[])[]
}

export const flowFeature = (feature: string): CellLabel => ({ label: `flow-features.${feature}` })

export const flowRows = (rows: (tables: FlowTables) => readonly Row[]) => async (): Promise<readonly Row[]> => {
  const { flowTables } = await import("~/.source/repository-facts/flows")

  return rows(flowTables)
}

export const glossaryRows = (table: keyof GlossaryTables) => async (): Promise<readonly Row[]> => {
  const { glossaryTables } = await import("~/.source/repository-facts/glossary")

  return glossaryTables[table]
}

export const tierFeatureRows = (tier: LicenseTier): Row[] =>
  FEATURE_STATUSES.flatMap((status) =>
    tierFeaturesWith({ status, tier }).map(({ id }) => [
      { label: `components.custom.pricing.tiers.${tier}.name` },
      { label: `components.custom.pricing.tiers.${tier}.features.${id}`, values: TIER_FEATURE_VALUES },
      { label: `components.custom.pricing.status.${status}` },
    ]),
  )

export const lintExceptionRow = ({ criterion, options, reason, rule, scope }: LintException): Row => [
  { label: `lint-exceptions.criteria.${criterion}` },
  rule,
  { label: `lint-exceptions.scopes.${scope}` },
  options?.map((option) => JSON.stringify(option)).join(", ") ?? "off",
  { label: `lint-exceptions.reasons.${reason}` },
]

interface SentenceEndingOptions {
  readonly endings: SentenceEndings
  readonly locales: readonly SupportedLocale[]
}

export const sentenceEndingRow = ({ endings, locales }: SentenceEndingOptions): Row => [
  I18N.SUPPORTED_LOCALES.filter((locale) => locales.includes(locale)),
  endings.statement,
  endings.question,
  endings.exclamation,
]

export const movedPageRow = ({ from, hash = "", to }: MovedPage): Row => [from, hash.length > 0 ? `${to}#${hash}` : to]

export const groupRows = (rows: readonly Row[]): RowGroup[] => {
  const groups = new Map<string, { readonly heading: Cell; readonly rows: (readonly Cell[])[] }>()

  for (const [heading, ...cells] of rows) {
    const key = JSON.stringify(heading)
    const group = groups.get(key) ?? { heading, rows: [] }
    group.rows.push(cells)
    groups.set(key, group)
  }

  return [...groups.values()]
}
