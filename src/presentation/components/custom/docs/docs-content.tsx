import { type JSX, type ReactNode, use } from "react"

import { InlineTOC } from "@fumadocs/base-ui/components/inline-toc"
import { DocsBody, DocsDescription, DocsPage, DocsTitle } from "@fumadocs/base-ui/layouts/docs/page"
import { TOCPopover, TOCProvider } from "@fumadocs/base-ui/layouts/docs/page/slots/toc"
import type { TOCItemType } from "fumadocs-core/toc"

import { docsPages } from "~/src/integrations/fumadocs/fumadocs.collections"
import type { DocsPage as DocsIndexPage } from "~/src/integrations/fumadocs/fumadocs.indexes"

import { DocsPageActions } from "~/src/presentation/components/custom/docs/docs-page-actions"
import { DocsPageSource } from "~/src/presentation/components/custom/docs/docs-page-source"
import { DocsToc } from "~/src/presentation/components/custom/docs/docs-toc"
import { mdxComponents } from "~/src/presentation/components/custom/mdx"

const SLOTS = { toc: { main: DocsToc, popover: TOCPopover, provider: TOCProvider } }
const TABLE_OF_CONTENTS_POPOVER = { enabled: false }

export interface DocsArticleToc {
  readonly toc: TOCItemType[]
  readonly tocTitle: ReactNode
}

interface DocsArticleProps extends Pick<DocsArticleToc, "toc">, Partial<Pick<DocsArticleToc, "tocTitle">> {
  readonly children: ReactNode
  readonly description: ReactNode
  readonly footer?: ReactNode
  readonly title: ReactNode
}

export const DocsArticle = ({ children, description, footer, title, toc, tocTitle }: DocsArticleProps): JSX.Element => (
  <>
    <div className="hidden" id="nd-toc-column" />
    <DocsPage
      slots={SLOTS}
      tableOfContent={{ enabled: toc.length > 0, ...(tocTitle !== undefined && { header: tocTitle }) }}
      tableOfContentPopover={TABLE_OF_CONTENTS_POPOVER}
      toc={toc}
    >
      <DocsTitle>{title}</DocsTitle>
      <DocsDescription className="mb-0">{description}</DocsDescription>
      <DocsPageActions />
      {toc.length > 0 && (
        <InlineTOC className="xl:hidden" items={toc}>
          {tocTitle}
        </InlineTOC>
      )}
      <DocsBody>{children}</DocsBody>
      {footer}
    </DocsPage>
  </>
)

const docsPageAt = (path: string) => {
  const page = docsPages.getPage(path)
  if (page === undefined) {
    throw new Error(`No compiled docs page at ${path}`)
  }

  return page
}

type DocsContentPage = Pick<DocsIndexPage, "description" | "modified" | "path" | "title">

type CompiledDocsPage = Awaited<ReturnType<ReturnType<typeof docsPageAt>["load"]>>

const loadedPages = new Map<string, CompiledDocsPage>()

interface DocsContentProps extends Partial<DocsArticleToc> {
  readonly page: DocsContentPage
}

const DocsContent = ({ page, toc, tocTitle }: DocsContentProps): JSX.Element => {
  const { body: Mdx, toc: pageToc } = loadedPages.get(page.path) ?? use(docsPageAt(page.path).load())

  return (
    <DocsArticle
      description={page.description}
      footer={<DocsPageSource modified={page.modified} path={page.path} />}
      title={page.title}
      toc={toc ?? pageToc}
      tocTitle={tocTitle}
    >
      <Mdx components={mdxComponents} />
    </DocsArticle>
  )
}

export const docsContent = {
  preload: async (path: string): Promise<void> => {
    loadedPages.set(path, await docsPageAt(path).load())
  },

  useContent: ({ article, page }: { readonly article?: DocsArticleToc | undefined; readonly page: DocsContentPage }): JSX.Element => (
    <DocsContent page={page} {...article} />
  ),
}
