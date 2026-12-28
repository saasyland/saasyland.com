declare module "virtual:content-indexes" {
  export const loadDocsIndex: (locale: import("~/src/integrations/use-intl/i18n.types").I18n["locale"]) => Promise<import("~/src/integrations/fumadocs/fumadocs.types").Fumadocs["docsNavigation"]>
  export const loadDocsPages: (locale: import("~/src/integrations/use-intl/i18n.types").I18n["locale"]) => Promise<import("~/src/integrations/fumadocs/fumadocs.types").Fumadocs["docsIndex"]["pages"]>
  export const loadBlogIndex: (locale: import("~/src/integrations/use-intl/i18n.types").I18n["locale"]) => Promise<import("~/src/integrations/fumadocs/fumadocs.types").Fumadocs["blogIndex"]>
}

declare module "virtual:docs-search" {
  export const SEARCH_INDEXES: Readonly<Record<import("~/src/integrations/use-intl/i18n.types").I18n["locale"], string>>
}

declare module "virtual:changelog-pages" {
  export const CHANGELOG_DAYS: Readonly<Record<import("~/src/integrations/use-intl/i18n.types").I18n["locale"], readonly string[]>>
  export const CHANGELOG_PAGES: Readonly<Record<string, () => Promise<import("fumadocs-mdx").CompiledMDXProperties>>>
}
