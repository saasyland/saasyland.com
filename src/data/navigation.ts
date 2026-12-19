import {
  BookOpen,
  ChartLine,
  CreditCard,
  Globe,
  GraduationCap,
  Home,
  KeyRound,
  type LucideIcon,
  Mail,
  Newspaper,
  Package,
  ReceiptText,
  Settings,
  SquarePen,
  TicketPercent,
  Users,
  UsersRound,
} from "lucide-react"

import {
  ADMIN_NAVIGATION_GROUP,
  FOOTER_COLUMN,
  type FooterNavigationColumn,
  type KeyboardShortcut,
  MARKETING_SECTION_IDS,
  MODIFIER_KEY,
  type NavigationEntry,
  PALETTE_KEY,
  SHORTCUT_SCOPE,
  type SiteEntry,
} from "~/src/data/navigation.constants"

import { ROUTES } from "~/src/routes"

export interface IconEntry extends NavigationEntry {
  readonly icon: LucideIcon
}

export interface AdminEntry extends IconEntry {
  readonly breadcrumbs?: Readonly<Record<string, string>>
}

export interface AdminNavigationGroup {
  readonly items: readonly AdminEntry[]
  readonly key: (typeof ADMIN_NAVIGATION_GROUP)[keyof typeof ADMIN_NAVIGATION_GROUP]
}

export const FOOTER_SECTIONS = [MARKETING_SECTION_IDS.FOUNDATION, MARKETING_SECTION_IDS.PRICING, MARKETING_SECTION_IDS.FAQ] as const

export const ADMIN_NAVIGATION: readonly AdminNavigationGroup[] = [
  {
    items: [
      { icon: Home, label: "navigation.auth.admin.dashboard", to: ROUTES.ADMIN.INDEX },
      { icon: ChartLine, label: "navigation.analytics.admin.analytics", to: ROUTES.ADMIN.ANALYTICS },
    ],
    key: ADMIN_NAVIGATION_GROUP.OVERVIEW,
  },
  {
    items: [
      { icon: Package, label: "navigation.products.admin.products", to: ROUTES.ADMIN.PRODUCTS },
      { icon: TicketPercent, label: "navigation.products.admin.discounts", to: ROUTES.ADMIN.DISCOUNTS },
    ],
    key: ADMIN_NAVIGATION_GROUP.CATALOG,
  },
  {
    items: [{ icon: ReceiptText, label: "navigation.payments.admin.orders", to: ROUTES.ADMIN.ORDERS }],
    key: ADMIN_NAVIGATION_GROUP.SALES,
  },
  {
    items: [
      {
        breadcrumbs: { create: "navigation.courses.breadcrumbs.create" },
        icon: GraduationCap,
        label: "navigation.courses.admin.courses",
        to: ROUTES.ADMIN.COURSES.INDEX,
      },
      {
        breadcrumbs: { compose: "navigation.newsletter.breadcrumbs.compose", issues: "navigation.newsletter.tabs.issues" },
        icon: Mail,
        label: "navigation.newsletter.admin.newsletter",
        to: ROUTES.ADMIN.NEWSLETTER.INDEX,
      },
      { icon: Newspaper, label: "navigation.post-editor.admin.blog", to: ROUTES.ADMIN.BLOG },
    ],
    key: ADMIN_NAVIGATION_GROUP.CONTENT,
  },
  {
    items: [
      { icon: Users, label: "navigation.auth.admin.userManagement", to: ROUTES.ADMIN.USERS.INDEX },
      { icon: Settings, label: "navigation.auth.admin.settings", to: ROUTES.ADMIN.SETTINGS },
    ],
    key: ADMIN_NAVIGATION_GROUP.ADMINISTRATION,
  },
]

export const ADMIN_COMMAND_ACTIONS: readonly IconEntry[] = [
  { icon: SquarePen, label: "navigation.courses.command.newCourse", to: ROUTES.ADMIN.COURSES.CREATE },
  { icon: Globe, label: "navigation.auth.command.viewSite", to: ROUTES.HOME },
]

export const ADMIN_DASHBOARD_ACTIONS: readonly IconEntry[] = [
  { icon: ReceiptText, label: "navigation.payments.dashboard.orders", to: ROUTES.ADMIN.ORDERS },
  { icon: UsersRound, label: "navigation.payments.dashboard.customers", to: ROUTES.ADMIN.USERS.CUSTOMERS },
]

export const USER_TABS = [
  { label: "navigation.auth.userTabs.allUsers", to: ROUTES.ADMIN.USERS.ALL },
  { label: "navigation.payments.userTabs.customers", to: ROUTES.ADMIN.USERS.CUSTOMERS },
  { label: "navigation.team.userTabs.invitations", to: ROUTES.ADMIN.USERS.INVITATIONS },
  { label: "navigation.auth.userTabs.auditLog", to: ROUTES.ADMIN.USERS.AUDIT_LOG },
] as const satisfies readonly NavigationEntry[]

export const APP_NAVIGATION: readonly IconEntry[] = [
  { icon: Home, label: "navigation.auth.app.overview", to: ROUTES.APP.INDEX },
  { icon: GraduationCap, label: "navigation.courses.app.courses", to: ROUTES.COURSES },
  { icon: KeyRound, label: "navigation.license.app.license", to: ROUTES.APP.LICENSE },
  { icon: CreditCard, label: "navigation.billing.app.billing", to: ROUTES.APP.BILLING },
  { icon: Settings, label: "navigation.auth.app.settings", to: ROUTES.APP.SETTINGS.INDEX },
]

export const APP_RESOURCE_NAVIGATION: readonly IconEntry[] = [
  { icon: BookOpen, label: "navigation.content.appResources.docs", to: ROUTES.DOCS.INDEX },
]

export const APP_COMMAND_ACTIONS: readonly IconEntry[] = [
  { icon: BookOpen, label: "navigation.content.command.docs", to: ROUTES.DOCS.INDEX },
]

export const KEYBOARD_SHORTCUTS: readonly KeyboardShortcut[] = [
  { keys: [MODIFIER_KEY, PALETTE_KEY], label: "navigation.auth.shortcuts.palette", scope: SHORTCUT_SCOPE.WORKSPACE },
  { keys: [MODIFIER_KEY, "B"], label: "navigation.auth.shortcuts.sidebar", scope: SHORTCUT_SCOPE.WORKSPACE },
  { keys: ["?"], label: "navigation.auth.shortcuts.help", scope: SHORTCUT_SCOPE.WORKSPACE },
  { keys: ["Esc"], label: "navigation.auth.shortcuts.dismiss", scope: SHORTCUT_SCOPE.WORKSPACE },
  { keys: ["↑", "↓"], label: "navigation.auth.shortcuts.move", scope: SHORTCUT_SCOPE.PALETTE },
  { keys: ["↵"], label: "navigation.auth.shortcuts.open", scope: SHORTCUT_SCOPE.PALETTE },
  { keys: ["Esc"], label: "navigation.auth.shortcuts.close", scope: SHORTCUT_SCOPE.PALETTE },
]

export const HEADER_NAVIGATION: readonly SiteEntry[] = [
  { hash: MARKETING_SECTION_IDS.FEATURES, label: "navigation.catalogue.header.features", to: ROUTES.HOME },
  { hash: MARKETING_SECTION_IDS.PRICING, label: "navigation.core.header.pricing", to: ROUTES.HOME },
  { label: "navigation.content.header.docs", to: ROUTES.DOCS.INDEX },
  { label: "navigation.content.header.blog", to: ROUTES.BLOG.INDEX },
  { label: "navigation.courses.header.courses", to: ROUTES.COURSES },
  { label: "navigation.auth.header.signIn", signedIn: { label: "navigation.auth.header.account" }, to: ROUTES.AUTH.SIGN_IN },
]

export const FOOTER_NAVIGATION: readonly FooterNavigationColumn[] = [
  {
    key: FOOTER_COLUMN.PRODUCT,
    links: [
      { label: "navigation.catalogue.footer.features", to: ROUTES.FEATURES },
      { label: "navigation.license.footer.tanstackStart", to: ROUTES.TANSTACK_START },
      { label: "navigation.license.footer.openSource", to: ROUTES.OPEN_SOURCE },
      { label: "navigation.content.footer.docs", to: ROUTES.DOCS.INDEX },
      { label: "navigation.content.footer.blog", to: ROUTES.BLOG.INDEX },
      { label: "navigation.content.footer.about", to: ROUTES.DOCS.PROJECT.ABOUT },
      { label: "navigation.affiliates.footer.affiliates", to: ROUTES.AFFILIATES },
      { label: "navigation.auth.footer.signIn", signedIn: { label: "navigation.auth.footer.account" }, to: ROUTES.AUTH.SIGN_IN },
    ],
  },
  {
    key: FOOTER_COLUMN.LEGAL,
    links: [
      { label: "navigation.legal.footer.privacy", to: ROUTES.PRIVACY },
      { label: "navigation.legal.footer.terms", to: ROUTES.TERMS },
      { label: "navigation.legal.footer.refunds", to: ROUTES.REFUNDS },
      { label: "navigation.license.footer.withdrawal", to: ROUTES.WITHDRAWAL },
      { label: "navigation.legal.footer.licence", to: ROUTES.LICENCE },
    ],
  },
]
