import { describe, expect, it } from "vite-plus/test"

import { loadLocaleMessages } from "~/src/platform/translations/i18n-messages"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { ROUTE_PATHS } from "~/src/modules/_core/constants/route-paths"

import {
  ADMIN_COMMAND_ACTIONS,
  ADMIN_DASHBOARD_ACTIONS,
  ADMIN_NAVIGATION,
  APP_COMMAND_ACTIONS,
  APP_NAVIGATION,
  APP_RESOURCE_NAVIGATION,
  FOOTER_NAVIGATION,
  HEADER_NAVIGATION,
  KEYBOARD_SHORTCUTS,
} from "~/src/data/navigation"
import { ADMIN_NAVIGATION_GROUP, FOOTER_COLUMN, MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { codeUnitOrder } from "~/src/lib/sort-order"

import { COMMAND_SEARCHES } from "~/src/presentation/components/custom/admin/admin-command-palette"
import { USER_TABS } from "~/src/presentation/components/custom/admin/admin-users-pending"
import { NEWSLETTER_TABS } from "~/src/presentation/components/custom/admin/newsletter-pending"

import sidebarMessages from "~/messages/en-US/pages.admin.sidebar.json"
import { ROUTES } from "~/src/routes"

const NAVIGATION = "navigation"
const NAVIGATION_MESSAGES = loadLocaleMessages({ locale: I18N.DEFAULT_LOCALE })[NAVIGATION]

const leafKeys = ({ prefix, value }: { readonly prefix: string; readonly value: unknown }): string[] => {
  if (typeof value !== "object" || value === null) {
    return [prefix]
  }

  return Object.entries(value).flatMap(([key, nested]) => leafKeys({ prefix: prefix.length > 0 ? `${prefix}.${key}` : key, value: nested }))
}

const LABELS = leafKeys({ prefix: NAVIGATION, value: NAVIGATION_MESSAGES })

const PATHS = new Set(ROUTE_PATHS.values())

const ADMIN_ITEMS = ADMIN_NAVIGATION.flatMap(({ items }) => items)

const SITE_ENTRIES = [...HEADER_NAVIGATION, ...FOOTER_NAVIGATION.flatMap(({ links }) => links)]

const ENTRY_LABELS = [
  ...[
    ...ADMIN_ITEMS,
    ...ADMIN_COMMAND_ACTIONS,
    ...ADMIN_DASHBOARD_ACTIONS,
    ...APP_COMMAND_ACTIONS,
    ...APP_NAVIGATION,
    ...APP_RESOURCE_NAVIGATION,
    ...SITE_ENTRIES,
    ...USER_TABS,
    ...NEWSLETTER_TABS,
    ...COMMAND_SEARCHES,
    ...KEYBOARD_SHORTCUTS,
  ].map(({ label }) => label),
  ...SITE_ENTRIES.flatMap(({ signedIn }) => (signedIn === undefined ? [] : [signedIn.label])),
  ...ADMIN_ITEMS.flatMap(({ breadcrumbs = {} }) => Object.values(breadcrumbs)),
]

describe("the website's navigation", () => {
  it("arranges the website's menus in their order", () => {
    expect(ADMIN_NAVIGATION.map(({ items, key }) => [key, items.map(({ to }) => to)])).toStrictEqual([
      [ADMIN_NAVIGATION_GROUP.OVERVIEW, [ROUTES.ADMIN.INDEX, ROUTES.ADMIN.ANALYTICS]],
      [ADMIN_NAVIGATION_GROUP.CATALOG, [ROUTES.ADMIN.PRODUCTS, ROUTES.ADMIN.DISCOUNTS]],
      [ADMIN_NAVIGATION_GROUP.SALES, [ROUTES.ADMIN.ORDERS]],
      [ADMIN_NAVIGATION_GROUP.CONTENT, [ROUTES.ADMIN.COURSES.INDEX, ROUTES.ADMIN.NEWSLETTER.INDEX, ROUTES.ADMIN.BLOG]],
      [ADMIN_NAVIGATION_GROUP.ADMINISTRATION, [ROUTES.ADMIN.USERS.INDEX, ROUTES.ADMIN.SETTINGS]],
    ])
    expect(ADMIN_DASHBOARD_ACTIONS.map(({ to }) => to)).toStrictEqual([ROUTES.ADMIN.ORDERS, ROUTES.ADMIN.USERS.CUSTOMERS])
    expect(APP_NAVIGATION.map(({ to }) => to)).toStrictEqual([
      ROUTES.APP.INDEX,
      ROUTES.COURSES,
      ROUTES.APP.LICENSE,
      ROUTES.APP.BILLING,
      ROUTES.APP.SETTINGS.INDEX,
    ])
    expect(HEADER_NAVIGATION.map(({ hash = "", to }) => `${to}#${hash}`)).toStrictEqual([
      `${ROUTES.HOME}#${MARKETING_SECTION_IDS.FEATURES}`,
      `${ROUTES.HOME}#${MARKETING_SECTION_IDS.PRICING}`,
      `${ROUTES.DOCS.INDEX}#`,
      `${ROUTES.BLOG.INDEX}#`,
      `${ROUTES.COURSES}#`,
      `${ROUTES.AUTH.SIGN_IN}#`,
    ])
    expect(FOOTER_NAVIGATION.map(({ key, links }) => [key, links.map(({ to }) => to)])).toStrictEqual([
      [
        FOOTER_COLUMN.PRODUCT,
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
      [FOOTER_COLUMN.LEGAL, [ROUTES.PRIVACY, ROUTES.TERMS, ROUTES.REFUNDS, ROUTES.WITHDRAWAL, ROUTES.LICENCE]],
    ])
  })

  it("labels exactly the admin groups in the admin sidebar", () => {
    expect(Object.keys(sidebarMessages.groups).toSorted(codeUnitOrder)).toStrictEqual(
      ADMIN_NAVIGATION.map(({ key }) => key).toSorted(codeUnitOrder),
    )
  })

  it("labels exactly the menu entries, user tabs and command palette searches, and gives breadcrumbs only to pages below a section", () => {
    expect(LABELS.toSorted(codeUnitOrder)).toStrictEqual([...new Set(ENTRY_LABELS)].toSorted(codeUnitOrder))
    expect(
      ADMIN_ITEMS.flatMap(({ breadcrumbs = {}, to }) => Object.keys(breadcrumbs).map((action) => `${to}/${action}`)).filter(
        (path) => !PATHS.has(path),
      ),
    ).toStrictEqual([])
  })

  it("counts every admin section on the landing page", () => {
    expect(REPOSITORY_FACTS.adminSections).toBe(ADMIN_ITEMS.length)
  })
})
