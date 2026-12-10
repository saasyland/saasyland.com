import type { JSX } from "react"

import { createClientLoader } from "fumadocs-mdx/runtime/browser"
import { CHANGELOG_PAGES } from "virtual:changelog-pages"

import type { DocsPage } from "~/src/integrations/fumadocs/fumadocs.indexes"

import { DocsArticle, type DocsArticleToc } from "~/src/presentation/components/custom/docs-content"
import { mdxComponents } from "~/src/presentation/components/custom/mdx"

export const changelogPage = createClientLoader(CHANGELOG_PAGES, {
  component: (
    { default: Mdx },
    { description, title, toc, tocTitle }: Pick<DocsPage, "description" | "title"> & DocsArticleToc,
  ): JSX.Element => (
    <DocsArticle description={description} title={title} toc={toc} tocTitle={tocTitle}>
      <Mdx components={mdxComponents} />
    </DocsArticle>
  ),
  id: "changelog-pages",
})
