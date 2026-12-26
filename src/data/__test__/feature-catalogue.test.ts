import { existsSync, readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { FEATURE_CATALOGUE, FEATURE_GROUP, FEATURE_SOURCES } from "~/src/data/feature-catalogue"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

import catalogue from "~/messages/en-US/feature-catalogue.json"
import page from "~/messages/en-US/pages.features.json"
import { ROUTES } from "~/src/routes"

const FEATURES = FEATURE_CATALOGUE.flatMap(({ features }) => features)

const CARD_HIGHLIGHTS = [4, 8]

const docsFile = (path: string): string => `content${path}.${I18N.DEFAULT_LOCALE}.mdx`

const docsIndexFile = (path: string): string => `content${path}/index.${I18N.DEFAULT_LOCALE}.mdx`

const FEATURES_DOCS = `${ROUTES.DOCS.INDEX}/features`

const FEATURES_FOLDER = `content${FEATURES_DOCS}`

const FEATURES_INDEX = "index"

const MESSAGES_DIRECTORY = "messages"

const DEFAULT_PAGE_SUFFIX = `.${I18N.DEFAULT_LOCALE}.mdx`

const MENU_SEPARATOR = /^---.+---$/u

const CLOSING_FULL_STOP = /[.。]$/u

const menuSchema = zod.object({ pages: zod.array(zod.string()) })

const groupTitleSchema = zod.object({ title: zod.string() })

const groupIdSchema = zod.enum(FEATURE_GROUP)

const groupTitlesSchema = zod.object({ groups: zod.record(groupIdSchema, groupTitleSchema) })

interface MenuGroup {
  readonly docs: readonly string[]
  readonly separator: string
}

interface MenuPlacement {
  readonly separator: string
  readonly slug: string
}

const FEATURE_PAGES = readdirSync(FEATURES_FOLDER)
  .filter((file) => file.endsWith(DEFAULT_PAGE_SUFFIX))
  .map((file) => file.slice(0, -DEFAULT_PAGE_SUFFIX.length))
  .filter((slug) => slug !== FEATURES_INDEX)
  .toSorted(codeUnitOrder)

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"))

const menuEntries = (locale: SupportedLocale): string[] => menuSchema.parse(readJson(join(FEATURES_FOLDER, `meta.${locale}.json`))).pages

const menuGroups = (locale: SupportedLocale): MenuGroup[] => {
  const { groups } = groupTitlesSchema.parse(readJson(join(MESSAGES_DIRECTORY, locale, "feature-catalogue.json")))

  return FEATURE_CATALOGUE.map(({ features, id }) => ({
    docs: features.map(({ docs }) => docs),
    separator: `---${groups[id].title.replace(CLOSING_FULL_STOP, "")}---`,
  }))
}

const menuPlacements = (entries: readonly string[]): MenuPlacement[] => {
  const placements: MenuPlacement[] = []
  let separator = ""
  for (const entry of entries) {
    if (MENU_SEPARATOR.test(entry)) {
      separator = entry
    } else {
      placements.push({ separator, slug: entry })
    }
  }

  return placements
}

const isLinked = ({ groups, separator, slug }: MenuPlacement & { readonly groups: readonly MenuGroup[] }): boolean =>
  groups.some((group) => group.separator === separator && group.docs.includes(`${FEATURES_DOCS}/${slug}`))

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
      expect([docsFile(docs), docsIndexFile(docs)].filter((file) => existsSync(file))).toHaveLength(1)
    }
  })
})

describe("the features menu", () => {
  it.each(I18N.SUPPORTED_LOCALES)(
    "groups every features page under a catalogue group that links to it, in the catalogue's order, in %s",
    (locale) => {
      const entries = menuEntries(locale)
      const groups = menuGroups(locale)
      const separators = entries.filter((entry) => MENU_SEPARATOR.test(entry))
      const placements = menuPlacements(entries)

      expect(separators).toStrictEqual(groups.map(({ separator }) => separator).filter((separator) => separators.includes(separator)))
      expect(new Set(placements.map(({ separator }) => separator)).size).toBe(separators.length)
      expect(placements.map(({ slug }) => slug).toSorted(codeUnitOrder)).toStrictEqual(FEATURE_PAGES)
      expect(placements.filter((placement) => !isLinked({ ...placement, groups }))).toStrictEqual([])
    },
  )
})
