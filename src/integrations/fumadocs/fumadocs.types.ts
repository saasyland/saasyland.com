import type { CHANGELOG_PAGES } from "virtual:changelog-pages"

import type { toBlogPostCard, toBlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"
import type { docsPages } from "~/src/integrations/fumadocs/fumadocs.collections"
import type { createContentIndexes } from "~/src/integrations/fumadocs/fumadocs.indexes"

export interface Fumadocs {
  blogIndex: Awaited<ReturnType<Fumadocs["contentIndexes"]["blog"]>>
  blogPost: Fumadocs["blogIndex"][number]
  blogPostCard: ReturnType<typeof toBlogPostCard>
  blogPostSummary: ReturnType<typeof toBlogPostSummary>
  changelogContent: Awaited<ReturnType<(typeof CHANGELOG_PAGES)[string]>>
  changelogPage: Fumadocs["docsPage"] & { readonly toc: Fumadocs["changelogTocItem"][] }
  changelogPages: { readonly days: readonly string[]; readonly pages: ReadonlyMap<number, string> }
  changelogTocItem: { readonly depth: number; readonly title: string; readonly url: string }
  contentIndexes: Awaited<ReturnType<typeof createContentIndexes>>
  docsContent: Awaited<ReturnType<NonNullable<ReturnType<typeof docsPages.getPage>>["load"]>>
  docsIndex: Awaited<ReturnType<Fumadocs["contentIndexes"]["docs"]>>
  docsNavigation: Pick<Fumadocs["docsIndex"], "tree">
  docsPage: Fumadocs["docsIndex"]["pages"][string]
}
