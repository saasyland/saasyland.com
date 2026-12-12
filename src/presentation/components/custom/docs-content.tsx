import type { JSX, ReactNode } from "react"

import { InlineTOC } from "@fumadocs/base-ui/components/inline-toc"
import { DocsBody, DocsDescription, DocsPage, DocsTitle } from "@fumadocs/base-ui/layouts/docs/page"
import { TOCPopover, TOCProvider } from "@fumadocs/base-ui/layouts/docs/page/slots/toc"
import browserCollections from "collections/browser"
import type { TOCItemType } from "fumadocs-core/toc"

import { DocsPageSource, type DocsPageSourceProps } from "~/src/presentation/components/custom/docs-page-source"
import { DocsToc } from "~/src/presentation/components/custom/docs-toc"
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

type DocsContentProps = DocsPageSourceProps & Partial<DocsArticleToc>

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
      <DocsDescription>{description}</DocsDescription>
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

export const docsContent = browserCollections.docs.createClientLoader<DocsContentProps>({
  component: ({ default: Mdx, frontmatter, toc }, { modified, path, toc: pageToc = toc, tocTitle }) => (
    <DocsArticle
      description={frontmatter.description}
      footer={<DocsPageSource modified={modified} path={path} />}
      title={frontmatter.title}
      toc={pageToc}
      tocTitle={tocTitle}
    >
      <Mdx components={mdxComponents} />
    </DocsArticle>
  ),
  id: "docs",
})
