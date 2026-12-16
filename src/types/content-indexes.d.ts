declare module "virtual:content-indexes" {
  type SupportedLocale = import("~/src/integrations/use-intl/i18n.config").SupportedLocale
  export const loadDocsIndex: (locale: SupportedLocale) => Promise<import("~/src/integrations/fumadocs/fumadocs.indexes").DocsNavigation>
  export const loadDocsPages: (locale: SupportedLocale) => Promise<import("~/src/integrations/fumadocs/fumadocs.indexes").DocsPages>
  export const loadBlogIndex: (locale: SupportedLocale) => Promise<import("~/src/integrations/fumadocs/fumadocs.indexes").BlogIndex>
}

declare module "virtual:docs-search" {
  export const SEARCH_INDEXES: Readonly<Record<import("~/src/integrations/use-intl/i18n.config").SupportedLocale, string>>
}

declare module "virtual:changelog-pages" {
  export const CHANGELOG_DAYS: Readonly<Record<import("~/src/integrations/use-intl/i18n.config").SupportedLocale, readonly string[]>>
  export const CHANGELOG_PAGES: Readonly<Record<string, () => Promise<import("fumadocs-mdx").CompiledMDXProperties>>>
}
