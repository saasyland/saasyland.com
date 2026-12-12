import type { JSX, ReactNode } from "react"

import { InlineTOC } from "@fumadocs/base-ui/components/inline-toc"
import { DocsBody, DocsDescription, DocsPage, DocsTitle } from "@fumadocs/base-ui/layouts/docs/page"
import { TOCPopover, TOCProvider } from "@fumadocs/base-ui/layouts/docs/page/slots/toc"
import browserCollections from "collections/browser"
import type { TOCItemType } from "fumadocs-core/toc"

import { DocsPageActions } from "~/src/presentation/components/custom/docs-page-actions"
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
  readonly title: ReactNode
}

export const DocsArticle = ({ children, description, title, toc, tocTitle }: DocsArticleProps): JSX.Element => (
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
      <DocsPageActions />
      {toc.length > 0 && (
        <InlineTOC className="xl:hidden" items={toc}>
          {tocTitle}
        </InlineTOC>
      )}
      <DocsBody>{children}</DocsBody>
    </DocsPage>
  </>
)

export const docsContent = browserCollections.docs.createClientLoader<DocsArticleToc | undefined>({
  component: ({ default: Mdx, frontmatter, toc }, props) => (
    <DocsArticle description={frontmatter.description} title={frontmatter.title} toc={props?.toc ?? toc} tocTitle={props?.tocTitle}>
      <Mdx components={mdxComponents} />
    </DocsArticle>
  ),
  id: "docs",
})
