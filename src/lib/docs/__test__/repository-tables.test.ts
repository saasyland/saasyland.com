import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { FEATURE } from "~/src/modules/_core/constants/feature"
import { PRICING } from "~/src/modules/_core/constants/pricing"
import { TIER_FEATURE_VALUES } from "~/src/modules/_core/constants/tier-feature-values"
import { LICENSE } from "~/src/modules/license/license.constants"

import {
  flowFeature,
  flowRows,
  glossaryRows,
  groupRows,
  rowNamespaces,
  sentenceEndingRow,
  tierFeatureRows,
} from "~/src/lib/docs/repository-tables"

import { flowTables } from "~/.source/repository-facts/flows"
import { glossaryTables } from "~/.source/repository-facts/glossary"

describe(flowFeature, () => {
  it("labels a flow's feature with its translated name", () => {
    expect(flowFeature("cli-api")).toStrictEqual({ label: "cli-api", namespace: NAMESPACES.FLOW_FEATURES })
  })
})

describe(flowRows, () => {
  it("loads the flow inventory and builds the rows from it", async () => {
    const load = flowRows(({ missing }) => missing.map(([id]) => [id] as const))

    await expect(load()).resolves.toStrictEqual(flowTables.missing.map(([id]) => [id]))
  })
})

describe(glossaryRows, () => {
  it("loads the named glossary table", async () => {
    await expect(glossaryRows("polishTerms")()).resolves.toStrictEqual(glossaryTables.polishTerms)
  })
})

describe(tierFeatureRows, () => {
  it("lists a tier's available features before the ones that are arriving, each with the values its text needs", () => {
    const features = FEATURE.STATUSES.flatMap((status) => PRICING.TIER_FEATURES.agency.filter((feature) => feature.status === status))

    expect(tierFeatureRows(LICENSE.TIER.AGENCY)).toStrictEqual(
      features.map(({ id, status }) => [
        { label: "tiers.agency.name", namespace: NAMESPACES.COMPONENTS.CUSTOM.PRICING },
        { label: `tiers.agency.features.${id}`, namespace: NAMESPACES.COMPONENTS.CUSTOM.PRICING, values: TIER_FEATURE_VALUES },
        { label: `status.${status}`, namespace: NAMESPACES.COMPONENTS.CUSTOM.PRICING },
      ]),
    )
  })
})

describe(sentenceEndingRow, () => {
  it("lists the locales in the order the site lists them, with their sentence endings", () => {
    expect(
      sentenceEndingRow({
        endings: { exclamation: "!", question: "?", statement: "." },
        locales: [I18N.SUPPORTED_LOCALE.PL_PL, I18N.SUPPORTED_LOCALE.EN_US],
      }),
    ).toStrictEqual([[I18N.SUPPORTED_LOCALE.EN_US, I18N.SUPPORTED_LOCALE.PL_PL], ".", "?", "!"])
  })
})

describe(rowNamespaces, () => {
  it("names each namespace the labels of the rows read once", () => {
    expect(
      rowNamespaces([
        [{ label: "auth", namespace: NAMESPACES.FLOW_FEATURES }, "sign-in"],
        [
          { label: "admin", namespace: NAMESPACES.FLOW_FEATURES },
          { label: "status.available", namespace: NAMESPACES.COMPONENTS.CUSTOM.PRICING },
        ],
      ]),
    ).toStrictEqual([NAMESPACES.FLOW_FEATURES, NAMESPACES.COMPONENTS.CUSTOM.PRICING])
  })

  it("names none for rows of values alone", () => {
    expect(rowNamespaces([[I18N.SUPPORTED_LOCALE.EN_US, 2, ["a", "b"], { text: "plain" }]])).toStrictEqual([])
  })
})

describe(groupRows, () => {
  it("collects the rows whose first cell has the same label, in the order the labels appear, and leaves out a row without one", () => {
    expect(
      groupRows([
        [{ label: "auth", namespace: NAMESPACES.FLOW_FEATURES }, "sign-in"],
        [{ label: "admin", namespace: NAMESPACES.FLOW_FEATURES }, "ban"],
        [{ label: "auth", namespace: NAMESPACES.FLOW_FEATURES }, "sign-out"],
        ["sign-up", 2],
      ]),
    ).toStrictEqual([
      { heading: { label: "auth", namespace: NAMESPACES.FLOW_FEATURES }, rows: [["sign-in"], ["sign-out"]] },
      { heading: { label: "admin", namespace: NAMESPACES.FLOW_FEATURES }, rows: [["ban"]] },
    ])
  })
})
