import type { ComponentProps, JSX } from "react"

import type { DocsPage } from "~/src/integrations/fumadocs/fumadocs.indexes"

import { useDocsContent } from "~/src/hooks/use-docs-content"

import { DocsArticle } from "~/src/presentation/components/custom/docs/docs-article"
import { DocsPageSource } from "~/src/presentation/components/custom/docs/docs-page-source"
import { mdxComponents } from "~/src/presentation/components/custom/mdx"

interface DocsContentProps extends Partial<Pick<ComponentProps<typeof DocsArticle>, "toc" | "tocTitle">> {
  readonly page: Pick<DocsPage, "description" | "modified" | "path" | "title">
}

export const DocsContent = ({ page, ...contents }: DocsContentProps): JSX.Element => {
  const compiled = useDocsContent(page.path)

  return (
    <DocsArticle description={page.description} footer={<DocsPageSource page={page} />} title={page.title} toc={compiled.toc} {...contents}>
      <compiled.body components={mdxComponents} />
    </DocsArticle>
  )
}
