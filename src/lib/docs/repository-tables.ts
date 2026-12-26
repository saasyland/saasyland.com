import type { TranslationValues } from "use-intl"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type { LicenseTier } from "~/src/modules/license/license.constants"
import { tierFeaturesWith } from "~/src/modules/license/license.features"

import { FEATURE_STATUSES } from "~/src/data/navigation.constants"
import { TIER_FEATURE_VALUES } from "~/src/data/tier-feature-values"

import type { Fact } from "~/src/lib/docs/repository-facts"
import type { SentenceEndings } from "~/src/lib/translations/heading-punctuation"

import type { FlowTables } from "~/.source/repository-facts/flows"
import type { GlossaryTables } from "~/.source/repository-facts/glossary"

export interface CellLabel {
  readonly label: string
  readonly namespace: string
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

const PRICING_NAMESPACE = "components.custom.pricing"

export const flowFeature = (feature: string): CellLabel => ({ label: feature, namespace: "flow-features" })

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
      { label: `tiers.${tier}.name`, namespace: PRICING_NAMESPACE },
      { label: `tiers.${tier}.features.${id}`, namespace: PRICING_NAMESPACE, values: TIER_FEATURE_VALUES },
      { label: `status.${status}`, namespace: PRICING_NAMESPACE },
    ]),
  )

interface SentenceEndingOptions {
  readonly endings: SentenceEndings
  readonly locales: readonly SupportedLocale[]
}

export const sentenceEndingRow = ({ endings, locales }: SentenceEndingOptions): Row => {
  const written = new Set(locales)

  return [I18N.SUPPORTED_LOCALES.filter((locale) => written.has(locale)), endings.statement, endings.question, endings.exclamation]
}

export const rowNamespaces = (rows: readonly Row[]): string[] => [
  ...new Set(rows.flat().flatMap((cell) => (typeof cell === "object" && "namespace" in cell ? [cell.namespace] : []))),
]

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
