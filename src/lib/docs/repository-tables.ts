import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { FEATURE } from "~/src/modules/_core/constants/feature"
import { TIER_FEATURE_VALUES } from "~/src/modules/_core/constants/tier-feature-values"
import type { RepositoryFacts } from "~/src/modules/_core/types/repository-facts"
import type { Translations } from "~/src/modules/_core/types/translations"
import { tierFeaturesWith } from "~/src/modules/license/license.pricing"
import type { License } from "~/src/modules/license/license.types"

import type { FlowTables } from "~/.source/repository-facts/flows"
import type { GlossaryTables } from "~/.source/repository-facts/glossary"

export const flowFeature = (feature: string): RepositoryFacts["cellLabel"] => ({ label: feature, namespace: NAMESPACES.FLOW_FEATURES })

export const flowRows =
  (rows: (tables: FlowTables) => readonly RepositoryFacts["row"][]) => async (): Promise<readonly RepositoryFacts["row"][]> => {
    const { flowTables } = await import("~/.source/repository-facts/flows")

    return rows(flowTables)
  }

export const glossaryRows = (table: keyof GlossaryTables) => async (): Promise<readonly RepositoryFacts["row"][]> => {
  const { glossaryTables } = await import("~/.source/repository-facts/glossary")

  return glossaryTables[table]
}

export const tierFeatureRows = (tier: License["select"]["tier"]): RepositoryFacts["row"][] =>
  FEATURE.STATUSES.flatMap((status) =>
    tierFeaturesWith({ status, tier }).map(({ id }) => [
      { label: `tiers.${tier}.name`, namespace: NAMESPACES.COMPONENTS.CUSTOM.PRICING },
      { label: `tiers.${tier}.features.${id}`, namespace: NAMESPACES.COMPONENTS.CUSTOM.PRICING, values: TIER_FEATURE_VALUES },
      { label: `status.${status}`, namespace: NAMESPACES.COMPONENTS.CUSTOM.PRICING },
    ]),
  )

export const sentenceEndingRow = ({
  endings,
  locales,
}: {
  readonly endings: Translations["sentenceEndings"]
  readonly locales: readonly I18n["locale"][]
}): RepositoryFacts["row"] => {
  const written = new Set(locales)

  return [I18N.SUPPORTED_LOCALES.filter((locale) => written.has(locale)), endings.statement, endings.question, endings.exclamation]
}

export const rowNamespaces = (rows: readonly RepositoryFacts["row"][]): string[] => [
  ...new Set(rows.flat().flatMap((cell) => (typeof cell === "object" && "namespace" in cell ? [cell.namespace] : []))),
]

interface LabelledRows {
  readonly heading: RepositoryFacts["cellLabel"]
  readonly rows: (readonly RepositoryFacts["cell"][])[]
}

export const groupRows = (rows: readonly RepositoryFacts["row"][]): LabelledRows[] => {
  const groups = new Map<string, LabelledRows>()
  const labelledRows = rows.flatMap(([heading, ...cells]) =>
    typeof heading === "object" && "label" in heading ? [{ cells, heading }] : [],
  )

  for (const { cells, heading } of labelledRows) {
    const group = groups.get(heading.label) ?? { heading, rows: [] }
    group.rows.push(cells)
    groups.set(heading.label, group)
  }

  return [...groups.values()]
}
