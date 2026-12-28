import { existsSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ADMIN_NAVIGATION } from "~/src/modules/_core/constants/admin-navigation"
import { APP_NAVIGATION } from "~/src/modules/_core/constants/app-navigation"
import { KEYBOARD_SHORTCUTS } from "~/src/modules/_core/constants/keyboard-shortcuts"
import { SITE_NAVIGATION } from "~/src/modules/_core/constants/site-navigation"
import type { SiteNavigation } from "~/src/modules/_core/types/site-navigation"

import { COMMAND_SEARCHES } from "~/src/hooks/admin/use-command-searches"

import { createTestRouter } from "~/src/lib/testing/render/render"

import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

const ADMIN_ITEMS = ADMIN_NAVIGATION.GROUPS.flatMap(({ items }) => items)

const FOOTER_LINKS = SITE_NAVIGATION.FOOTER.flatMap(({ links }) => links)

const MENUS: readonly { readonly entries: readonly SiteNavigation["link"][]; readonly menu: string }[] = [
  { entries: ADMIN_ITEMS, menu: "admin" },
  { entries: ADMIN_NAVIGATION.COMMAND_ACTIONS, menu: "command" },
  { entries: ADMIN_NAVIGATION.DASHBOARD_ACTIONS, menu: "dashboard" },
  { entries: APP_NAVIGATION.PAGES, menu: "app" },
  { entries: APP_NAVIGATION.RESOURCES, menu: "app resources" },
  { entries: APP_NAVIGATION.COMMAND_ACTIONS, menu: "app command" },
  { entries: SITE_NAVIGATION.HEADER, menu: "header" },
  { entries: FOOTER_LINKS, menu: "footer" },
  { entries: ADMIN_NAVIGATION.USER_TABS, menu: "user tabs" },
]

const ENTRIES = MENUS.flatMap(({ entries }) => entries)

const LABELS = [
  ...ENTRIES.map(({ label }) => label),
  ...[...SITE_NAVIGATION.HEADER, ...FOOTER_LINKS].flatMap(({ signedIn }) => (signedIn ? [signedIn.label] : [])),
  ...ADMIN_ITEMS.flatMap(({ breadcrumbs = [] }) => breadcrumbs.map(({ label }) => label)),
  ...COMMAND_SEARCHES.map(({ label }) => label),
  ...KEYBOARD_SHORTCUTS.LIST.map(({ label }) => label),
]

const ROUTE_PATHS = new Set(Object.keys(createTestRouter({ path: ROUTES.HOME, routeTree }).routesByPath))

const isDocsPage = (to: string): boolean => existsSync(`content${to}.${I18N.DEFAULT_LOCALE}.mdx`)

const destination = ({ hash = "", to }: SiteNavigation["link"]): string => `${to}#${hash}`

describe("the menus", () => {
  it.each(MENUS)("gives every $menu entry its own label and page", ({ entries }) => {
    expect(new Set(entries.map(({ label }) => label)).size).toBe(entries.length)
    expect(new Set(entries.map((entry) => destination(entry))).size).toBe(entries.length)
  })

  it("keeps each admin group and footer column once, and none of them empty", () => {
    expect(new Set(ADMIN_NAVIGATION.GROUPS.map(({ key }) => key)).size).toBe(ADMIN_NAVIGATION.GROUPS.length)
    expect(new Set(SITE_NAVIGATION.FOOTER.map(({ key }) => key)).size).toBe(SITE_NAVIGATION.FOOTER.length)
    expect(
      [...ADMIN_NAVIGATION.GROUPS.map(({ items }) => items), ...SITE_NAVIGATION.FOOTER.map(({ links }) => links)].filter(
        ({ length }) => length === 0,
      ),
    ).toStrictEqual([])
  })

  it("points every entry at a page of the route tree or a docs page", () => {
    expect(
      ENTRIES.map(({ to }) => to)
        .filter((to) => !ROUTE_PATHS.has(to))
        .filter((to) => !isDocsPage(to)),
    ).toStrictEqual([])
  })

  it.each(I18N.SUPPORTED_LOCALES)(
    "labels every entry, signed-in variant, breadcrumb, command palette search and keyboard shortcut in %s",
    (locale) => {
      const messages = getTestMessages(locale)

      for (const label of LABELS) {
        expect(messages).toHaveProperty(label.split("."), expect.stringMatching(/\S/u))
      }
    },
  )
})
