export const FEATURE_STATUS = {
  ARRIVING: "arriving",
  AVAILABLE: "available",
  PLANNED: "planned",
} as const

export const FEATURE_STATUSES = [FEATURE_STATUS.AVAILABLE, FEATURE_STATUS.ARRIVING] as const

export type FeatureStatus = (typeof FEATURE_STATUSES)[number]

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

export const HELP_KEY = "?"

export const FOOTER_COLUMN = {
  LEGAL: "legal",
  PRODUCT: "product",
} as const

export interface NavigationEntry {
  readonly label: string
  readonly to: string
}

export interface NavigationPermission {
  readonly admin?: readonly "access"[]
  readonly analytics?: readonly "read"[]
  readonly blog?: readonly "read"[]
  readonly course?: readonly ("create" | "read")[]
  readonly newsletter?: readonly "read"[]
  readonly order?: readonly "read"[]
  readonly product?: readonly "read"[]
  readonly user?: readonly "list"[]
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
