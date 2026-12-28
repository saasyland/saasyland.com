import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ADMIN_NAVIGATION } from "~/src/modules/_core/constants/admin-navigation"
import { APP_NAVIGATION } from "~/src/modules/_core/constants/app-navigation"
import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { KEYBOARD_SHORTCUTS } from "~/src/modules/_core/constants/keyboard-shortcuts"
import { NAVIGATION_GROUP } from "~/src/modules/_core/constants/navigation-group"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { SITE_NAVIGATION } from "~/src/modules/_core/constants/site-navigation"
import { routePaths } from "~/src/modules/_core/utils/route-paths"

import { COMMAND_SEARCHES } from "~/src/hooks/admin/use-command-searches"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { loadLocaleMessages } from "~/src/lib/translations/i18n-messages"

import sidebarMessages from "~/messages/en-US/pages.admin.sidebar.json"
import { ROUTES } from "~/src/routes"

const NAVIGATION = "navigation"
const NAVIGATION_MESSAGES = loadLocaleMessages({ locale: I18N.DEFAULT_LOCALE })[NAVIGATION]

const leafKeys = ({ prefix, value }: { readonly prefix: string; readonly value: unknown }): string[] => {
  if (typeof value === "object" && value) {
    return Object.entries(value).flatMap(([key, nested]) => leafKeys({ prefix: `${prefix}.${key}`, value: nested }))
  }

  return [prefix]
}

const LABELS = leafKeys({ prefix: NAVIGATION, value: NAVIGATION_MESSAGES })

const PATHS = new Set(routePaths().values())

const ADMIN_ITEMS = ADMIN_NAVIGATION.GROUPS.flatMap(({ items }) => items)

const SITE_ENTRIES = [...SITE_NAVIGATION.HEADER, ...SITE_NAVIGATION.FOOTER.flatMap(({ links }) => links)]

const ENTRY_LABELS = [
  ...[
    ...ADMIN_ITEMS,
    ...ADMIN_NAVIGATION.COMMAND_ACTIONS,
    ...ADMIN_NAVIGATION.DASHBOARD_ACTIONS,
    ...APP_NAVIGATION.COMMAND_ACTIONS,
    ...APP_NAVIGATION.PAGES,
    ...APP_NAVIGATION.RESOURCES,
    ...SITE_ENTRIES,
    ...ADMIN_NAVIGATION.USER_TABS,
    ...ADMIN_NAVIGATION.NEWSLETTER_TABS,
    ...COMMAND_SEARCHES,
    ...KEYBOARD_SHORTCUTS.LIST,
  ].map(({ label }) => label),
  ...SITE_ENTRIES.flatMap(({ signedIn }) => (signedIn ? [signedIn.label] : [])),
  ...ADMIN_ITEMS.flatMap(({ breadcrumbs = [] }) => breadcrumbs.map(({ label }) => label)),
]

describe("the website's navigation", () => {
  it("arranges the website's menus in their order", () => {
    expect(ADMIN_NAVIGATION.GROUPS.map(({ items, key }) => [key, items.map(({ to }) => to)])).toStrictEqual([
      [NAVIGATION_GROUP.ADMIN.OVERVIEW, [ROUTES.ADMIN.INDEX, ROUTES.ADMIN.ANALYTICS]],
      [NAVIGATION_GROUP.ADMIN.CATALOG, [ROUTES.ADMIN.PRODUCTS, ROUTES.ADMIN.DISCOUNTS]],
      [NAVIGATION_GROUP.ADMIN.SALES, [ROUTES.ADMIN.ORDERS.INDEX]],
      [NAVIGATION_GROUP.ADMIN.CONTENT, [ROUTES.ADMIN.COURSES.INDEX, ROUTES.ADMIN.NEWSLETTER.INDEX, ROUTES.ADMIN.BLOG.INDEX]],
      [NAVIGATION_GROUP.ADMIN.ADMINISTRATION, [ROUTES.ADMIN.USERS.INDEX, ROUTES.ADMIN.SETTINGS]],
    ])
    expect(ADMIN_NAVIGATION.DASHBOARD_ACTIONS.map(({ to }) => to)).toStrictEqual([ROUTES.ADMIN.ORDERS.INDEX, ROUTES.ADMIN.USERS.CUSTOMERS])
    expect(APP_NAVIGATION.PAGES.map(({ to }) => to)).toStrictEqual([
      ROUTES.APP.INDEX,
      ROUTES.COURSES.INDEX,
      ROUTES.APP.LICENSE,
      ROUTES.APP.BILLING,
      ROUTES.APP.SETTINGS.INDEX,
    ])
    expect(SITE_NAVIGATION.HEADER.map(({ hash = "", to }) => `${to}#${hash}`)).toStrictEqual([
      `${ROUTES.HOME}#${ELEMENT_IDS.MARKETING_SECTION.FEATURES}`,
      `${ROUTES.HOME}#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`,
      `${ROUTES.DOCS.INDEX}#`,
      `${ROUTES.BLOG.INDEX}#`,
      `${ROUTES.COURSES.INDEX}#`,
      `${ROUTES.AUTH.SIGN_IN}#`,
    ])
    expect(SITE_NAVIGATION.FOOTER.map(({ key, links }) => [key, links.map(({ to }) => to)])).toStrictEqual([
      [
        NAVIGATION_GROUP.FOOTER.PRODUCT,
        [
          ROUTES.FEATURES,
          ROUTES.TANSTACK_START,
          ROUTES.OPEN_SOURCE,
          ROUTES.DOCS.INDEX,
          ROUTES.BLOG.INDEX,
          ROUTES.DOCS.PROJECT.ABOUT,
          ROUTES.AFFILIATES,
          ROUTES.AUTH.SIGN_IN,
        ],
      ],
      [NAVIGATION_GROUP.FOOTER.LEGAL, [ROUTES.PRIVACY, ROUTES.TERMS, ROUTES.REFUNDS, ROUTES.WITHDRAWAL, ROUTES.LICENCE]],
    ])
  })

  it("labels exactly the admin groups in the admin sidebar", () => {
    expect(Object.keys(sidebarMessages.groups).toSorted(codeUnitOrder)).toStrictEqual(
      ADMIN_NAVIGATION.GROUPS.map(({ key }) => key).toSorted(codeUnitOrder),
    )
  })

  it("labels exactly the menu entries, user tabs and command palette searches, and gives breadcrumbs only to pages below a section", () => {
    expect(LABELS.toSorted(codeUnitOrder)).toStrictEqual([...new Set(ENTRY_LABELS)].toSorted(codeUnitOrder))

    const breadcrumbs = ADMIN_ITEMS.flatMap(({ breadcrumbs: below = [], to: section }) => below.map(({ to }) => ({ section, to })))

    expect(breadcrumbs.filter(({ to }) => !PATHS.has(to))).toStrictEqual([])
    expect(breadcrumbs.filter(({ section, to }) => !to.startsWith(`${section}/`))).toStrictEqual([])
  })

  it("counts every admin section on the landing page", () => {
    expect(REPOSITORY_FACTS.adminSections).toBe(ADMIN_ITEMS.length)
  })
})
