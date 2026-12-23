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
import type { GlossaryTables, PolishContextTerms } from "~/.source/repository-facts/glossary"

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

const LINT_NAMESPACE = "lint-exceptions"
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

export const loadPolishContextTerms = async (): Promise<PolishContextTerms> => {
  const { polishContextTerms } = await import("~/.source/repository-facts/glossary")

  return polishContextTerms
}

export const tierFeatureRows = (tier: LicenseTier): Row[] =>
  FEATURE_STATUSES.flatMap((status) =>
    tierFeaturesWith({ status, tier }).map(({ id }) => [
      { label: `tiers.${tier}.name`, namespace: PRICING_NAMESPACE },
      { label: `tiers.${tier}.features.${id}`, namespace: PRICING_NAMESPACE, values: TIER_FEATURE_VALUES },
      { label: `status.${status}`, namespace: PRICING_NAMESPACE },
    ]),
  )

const lintScopeCell = (scope: LintException["scope"]): Cell => {
  if (typeof scope === "string") {
    return { label: `scopes.${scope}`, namespace: LINT_NAMESPACE }
  }

  return { label: "files", namespace: LINT_NAMESPACE, values: { count: scope.length } }
}

export const lintExceptionRow = ({ criterion, options, reason, rule, scope }: LintException): Row => [
  { label: `criteria.${criterion}`, namespace: LINT_NAMESPACE },
  rule,
  lintScopeCell(scope),
  options?.map((option) => JSON.stringify(option)).join(", ") ?? "off",
  { label: `reasons.${reason}`, namespace: LINT_NAMESPACE },
]

interface SentenceEndingOptions {
  readonly endings: SentenceEndings
  readonly locales: readonly SupportedLocale[]
}

export const sentenceEndingRow = ({ endings, locales }: SentenceEndingOptions): Row => {
  const written = new Set(locales)

  return [I18N.SUPPORTED_LOCALES.filter((locale) => written.has(locale)), endings.statement, endings.question, endings.exclamation]
}

export const movedPageRow = ({ from, hash = "", to }: MovedPage): Row => [from, hash.length > 0 ? `${to}#${hash}` : to]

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
