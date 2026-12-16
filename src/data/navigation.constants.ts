import type { LucideIcon } from "lucide-react"

export const FEATURE_STATUS = {
  ARRIVING: "arriving",
  AVAILABLE: "available",
  PLANNED: "planned",
} as const

export const FEATURE_STATUSES = [FEATURE_STATUS.AVAILABLE, FEATURE_STATUS.ARRIVING] as const

export type FeatureStatus = (typeof FEATURE_STATUSES)[number]

export const SITE_CONTENT_ID = "content"

export const SITE_HEADER_ID = "site-header"

export const DOCS_CONTENT_ID = "nd-page"

export const SITE_MENU_ID = "site-menu"

export const SITE_MENU_BUTTON_ID = "site-menu-button"

export const NAVIGATION_PENDING_MS = 400

export const NAVIGATION_PRELOAD_DELAY_MS = 100

export const NAVIGATION_PENDING_MIN_MS = 0

export const NAVIGATION_PROGRESS_DELAY_MS = 100

export const MARKETING_SECTION_IDS = {
  CLI: "cli",
  FAQ: "faq",
  FEATURES: "features",
  FLOOR: "floor",
  FOUNDATION: "foundation",
  GATE: "gate",
  MANIFESTO: "manifesto",
  PRICING: "pricing",
  QUALITY: "quality",
  TOOLKIT: "toolkit",
} as const

export const ADMIN_NAVIGATION_GROUP = {
  ADMINISTRATION: "administration",
  CATALOG: "catalog",
  CONTENT: "content",
  OVERVIEW: "overview",
  SALES: "sales",
} as const

export const SHORTCUT_SCOPE = {
  PALETTE: "palette",
  WORKSPACE: "workspace",
} as const

export const SHORTCUT_SCOPES = [SHORTCUT_SCOPE.WORKSPACE, SHORTCUT_SCOPE.PALETTE] as const

export const MODIFIER_KEY = "mod"

export const PALETTE_KEY = "K"

export const MODIFIER_KEYS = {
  APPLE: "⌘",
  OTHER: "Ctrl",
} as const

export const FOOTER_COLUMN = {
  LEGAL: "legal",
  PRODUCT: "product",
} as const

export interface NavigationEntry {
  readonly label: string
  readonly to: string
}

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

export interface SiteEntry extends NavigationEntry {
  readonly hash?: string
  readonly signedIn?: Pick<NavigationEntry, "label">
}

export interface KeyboardShortcut {
  readonly keys: readonly string[]
  readonly label: string
  readonly scope: (typeof SHORTCUT_SCOPES)[number]
}

export interface FooterNavigationColumn {
  readonly key: (typeof FOOTER_COLUMN)[keyof typeof FOOTER_COLUMN]
  readonly links: readonly SiteEntry[]
}
