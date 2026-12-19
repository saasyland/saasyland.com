import { describe, expect, it } from "vite-plus/test"

import { LINT_CRITERION, LINT_SCOPE } from "~/src/platform/lint/exceptions"

import { LICENSE_TIER } from "~/src/modules/license/license.constants"

import { TIER_FEATURES } from "~/src/data/license"
import { FEATURE_STATUSES } from "~/src/data/navigation.constants"
import { TIER_FEATURE_VALUES } from "~/src/data/tier-feature-values"

import {
  flowFeature,
  flowRows,
  glossaryRows,
  groupRows,
  lintExceptionRow,
  movedPageRow,
  sentenceEndingRow,
  tierFeatureRows,
} from "~/src/lib/repository-tables"

import { flowTables } from "~/.source/repository-facts/flows"
import { glossaryTables } from "~/.source/repository-facts/glossary"

const LINT_EXCEPTION = {
  criterion: LINT_CRITERION.NOT_IN_TOOLCHAIN,
  reason: "modern-syntax",
  rule: "oxc/no-async-await",
  scope: LINT_SCOPE.ALL,
}

describe("flowFeature", () => {
  it("labels a flow's feature with its translated name", () => {
    expect(flowFeature("cli-api")).toStrictEqual({ label: "flow-features.cli-api" })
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
        { label: "components.custom.pricing.tiers.agency.name" },
        { label: `components.custom.pricing.tiers.agency.features.${id}`, values: TIER_FEATURE_VALUES },
        { label: `components.custom.pricing.status.${status}` },
      ]),
    )
  })
})

describe("lintExceptionRow", () => {
  it("shows a rule without options as off", () => {
    expect(lintExceptionRow(LINT_EXCEPTION)).toStrictEqual([
      { label: `lint-exceptions.criteria.${LINT_CRITERION.NOT_IN_TOOLCHAIN}` },
      "oxc/no-async-await",
      { label: `lint-exceptions.scopes.${LINT_SCOPE.ALL}` },
      "off",
      { label: "lint-exceptions.reasons.modern-syntax" },
    ])
  })

  it("shows the options of a rule that stays on", () => {
    expect(lintExceptionRow({ ...LINT_EXCEPTION, options: [{ max: 2 }, "always"] })).toContain('{"max":2}, "always"')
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

describe("movedPageRow", () => {
  it("names the page a moved page went to", () => {
    expect(movedPageRow({ from: "/about", to: "/" })).toStrictEqual(["/about", "/"])
  })

  it("adds the section when the page became part of another one", () => {
    expect(movedPageRow({ from: "/old", hash: "section", to: "/docs" })).toStrictEqual(["/old", "/docs#section"])
  })
})

describe("groupRows", () => {
  it("collects the rows that share a first cell, in the order the cells appear", () => {
    expect(
      groupRows([
        [{ label: "flow-features.auth" }, "sign-in"],
        [{ label: "flow-features.admin" }, "ban"],
        [{ label: "flow-features.auth" }, "sign-out"],
      ]),
    ).toStrictEqual([
      { heading: { label: "flow-features.auth" }, rows: [["sign-in"], ["sign-out"]] },
      { heading: { label: "flow-features.admin" }, rows: [["ban"]] },
    ])
  })
})
