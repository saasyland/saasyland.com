import type { JSX, ReactNode } from "react"

import { InlineTOC } from "@fumadocs/base-ui/components/inline-toc"
import { DocsBody, DocsDescription, DocsPage, DocsTitle } from "@fumadocs/base-ui/layouts/docs/page"
import { TOCPopover, TOCProvider } from "@fumadocs/base-ui/layouts/docs/page/slots/toc"
import browserCollections from "collections/browser"
import type { TOCItemType } from "fumadocs-core/toc"

import { DocsToc } from "~/src/presentation/components/custom/docs-toc"
import { mdxComponents } from "~/src/presentation/components/custom/mdx"

const SLOTS = { toc: { main: DocsToc, popover: TOCPopover, provider: TOCProvider } }
const TABLE_OF_CONTENTS_POPOVER = { enabled: false }

interface DocsArticleProps {
  readonly children: ReactNode
  readonly description: ReactNode
  readonly title: ReactNode
  readonly toc: TOCItemType[]
}

export const DocsArticle = ({ children, description, title, toc }: DocsArticleProps): JSX.Element => (
  <>
    <div className="hidden" id="nd-toc-column" />
    <DocsPage slots={SLOTS} tableOfContent={{ enabled: toc.length > 0 }} tableOfContentPopover={TABLE_OF_CONTENTS_POPOVER} toc={toc}>
      <DocsTitle>{title}</DocsTitle>
      <DocsDescription>{description}</DocsDescription>
      {toc.length > 0 && <InlineTOC className="xl:hidden" items={toc} />}
      <DocsBody>{children}</DocsBody>
    </DocsPage>
  </>
)

export const docsContent = browserCollections.docs.createClientLoader({
  component: ({ default: Mdx, frontmatter, toc }) => (
    <DocsArticle description={frontmatter.description} title={frontmatter.title} toc={toc}>
      <Mdx components={mdxComponents} />
    </DocsArticle>
  ),
  id: "docs",
})
