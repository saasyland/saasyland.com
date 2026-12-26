import { describe, expect, it } from "vite-plus/test"

import { LICENSE_TIER } from "~/src/modules/license/license.constants"

import { TIER_FEATURES } from "~/src/data/license"
import { FEATURE_STATUSES } from "~/src/data/navigation.constants"
import { TIER_FEATURE_VALUES } from "~/src/data/tier-feature-values"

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

describe("flowFeature", () => {
  it("labels a flow's feature with its translated name", () => {
    expect(flowFeature("cli-api")).toStrictEqual({ label: "cli-api", namespace: "flow-features" })
  })
})

describe("flowRows", () => {
  it("loads the flow inventory and builds the rows from it", async () => {
    const load = flowRows(({ missing }) => missing.map(([id]) => [id] as const))

    await expect(load()).resolves.toStrictEqual(flowTables.missing.map(([id]) => [id]))
  })
})

describe("glossaryRows", () => {
  it("loads the named glossary table", async () => {
    await expect(glossaryRows("polishTerms")()).resolves.toStrictEqual(glossaryTables.polishTerms)
  })
})

describe("tierFeatureRows", () => {
  it("lists a tier's available features before the ones that are arriving, each with the values its text needs", () => {
    const features = FEATURE_STATUSES.flatMap((status) => TIER_FEATURES.agency.filter((feature) => feature.status === status))

    expect(tierFeatureRows(LICENSE_TIER.AGENCY)).toStrictEqual(
      features.map(({ id, status }) => [
        { label: "tiers.agency.name", namespace: "components.custom.pricing" },
        { label: `tiers.agency.features.${id}`, namespace: "components.custom.pricing", values: TIER_FEATURE_VALUES },
        { label: `status.${status}`, namespace: "components.custom.pricing" },
      ]),
    )
  })
})

describe("sentenceEndingRow", () => {
  it("lists the locales in the order the site lists them, with their sentence endings", () => {
    expect(sentenceEndingRow({ endings: { exclamation: "!", question: "?", statement: "." }, locales: ["pl-PL", "en-US"] })).toStrictEqual([
      ["en-US", "pl-PL"],
      ".",
      "?",
      "!",
    ])
  })
})

describe("rowNamespaces", () => {
  it("names each namespace the labels of the rows read once", () => {
    expect(
      rowNamespaces([
        [{ label: "auth", namespace: "flow-features" }, "sign-in"],
        [
          { label: "admin", namespace: "flow-features" },
          { label: "status.available", namespace: "components.custom.pricing" },
        ],
      ]),
    ).toStrictEqual(["flow-features", "components.custom.pricing"])
  })

  it("names none for rows of values alone", () => {
    expect(rowNamespaces([["en-US", 2, ["a", "b"], { text: "plain" }]])).toStrictEqual([])
  })
})

describe("groupRows", () => {
  it("collects the rows that share a first cell, in the order the cells appear", () => {
    expect(
      groupRows([
        [{ label: "auth", namespace: "flow-features" }, "sign-in"],
        [{ label: "admin", namespace: "flow-features" }, "ban"],
        [{ label: "auth", namespace: "flow-features" }, "sign-out"],
      ]),
    ).toStrictEqual([
      { heading: { label: "auth", namespace: "flow-features" }, rows: [["sign-in"], ["sign-out"]] },
      { heading: { label: "admin", namespace: "flow-features" }, rows: [["ban"]] },
    ])
  })
})
