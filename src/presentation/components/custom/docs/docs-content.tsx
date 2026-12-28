import { type ComponentProps, type JSX, use } from "react"

import { loadDocsContent, loadedDocsContent } from "~/src/integrations/fumadocs/fumadocs.docs-content"
import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"

import { DocsArticle } from "~/src/presentation/components/custom/docs/docs-article"
import { DocsPageSource } from "~/src/presentation/components/custom/docs/docs-page-source"
import { mdxComponents } from "~/src/presentation/components/custom/mdx/mdx-components"

interface DocsContentProps extends Partial<Pick<ComponentProps<typeof DocsArticle>, "toc" | "tocTitle">> {
  readonly page: Pick<Fumadocs["docsPage"], "description" | "modified" | "path" | "title">
}

export const DocsContent = ({ page, ...contents }: DocsContentProps): JSX.Element => {
  const content = loadedDocsContent(page.path) ?? use(loadDocsContent(page.path))

  return (
    <DocsArticle description={page.description} footer={<DocsPageSource page={page} />} title={page.title} toc={content.toc} {...contents}>
      <content.body components={mdxComponents} />
    </DocsArticle>
  )
}
