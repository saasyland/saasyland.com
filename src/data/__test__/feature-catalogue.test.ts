import { existsSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { FEATURE_CATALOGUE, FEATURE_GROUP, FEATURE_SOURCES } from "~/src/data/feature-catalogue"

import { codeUnitOrder } from "~/src/lib/sort-order"

import catalogue from "~/messages/en-US/feature-catalogue.json"
import page from "~/messages/en-US/pages.features.json"
import { ROUTES } from "~/src/routes"

const FEATURES = FEATURE_CATALOGUE.flatMap(({ features }) => features)

const CARD_HIGHLIGHTS = [4, 8]

const docsFile = (path: string): string => `content${path}.${I18N.DEFAULT_LOCALE}.mdx`

const docsIndexFile = (path: string): string => `content${path}/index.${I18N.DEFAULT_LOCALE}.mdx`

describe("the feature catalogue", () => {
  it("lists every group once, in the order the copy names them", () => {
    expect(FEATURE_CATALOGUE.map(({ id }) => id)).toStrictEqual(Object.keys(catalogue.groups))
    expect(FEATURE_CATALOGUE.map(({ id }) => id).toSorted(codeUnitOrder)).toStrictEqual(
      Object.values(FEATURE_GROUP).toSorted(codeUnitOrder),
    )
  })

  it("names every feature once, with a title in its group and one description", () => {
    expect(new Set(FEATURES.map(({ id }) => id)).size).toBe(FEATURES.length)
    for (const group of FEATURE_CATALOGUE) {
      expect(group.features.map(({ id }) => id)).toStrictEqual(Object.keys(catalogue.groups[group.id].features))
    }
    expect(FEATURES.map(({ id }) => id).toSorted(codeUnitOrder)).toStrictEqual(Object.keys(page.features).toSorted(codeUnitOrder))
  })

  it("fills each landing card with four features, or eight on a wide card", () => {
    for (const { features } of FEATURE_CATALOGUE) {
      expect(CARD_HIGHLIGHTS).toContain(features.filter(({ highlight }) => highlight).length)
    }
  })

  it("says where each feature lives, each place once and in the legend's order", () => {
    for (const { sources } of FEATURES) {
      expect(sources.length).toBeGreaterThan(0)
      expect(FEATURE_SOURCES.filter((source) => sources.includes(source))).toStrictEqual(sources)
    }
  })

  it("links every feature to a docs page that exists", () => {
    for (const { docs } of FEATURES) {
      expect(docs.startsWith(`${ROUTES.DOCS.INDEX}/`)).toBe(true)
      expect(existsSync(docsFile(docs)) || existsSync(docsIndexFile(docs))).toBe(true)
    }
  })
})
