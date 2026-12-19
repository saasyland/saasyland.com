import type { JSX, PropsWithChildren, ReactNode } from "react"

import { InlineTOC } from "@fumadocs/base-ui/components/inline-toc"
import { DocsBody, DocsDescription, DocsPage, DocsTitle } from "@fumadocs/base-ui/layouts/docs/page"
import { TOCPopover, TOCProvider } from "@fumadocs/base-ui/layouts/docs/page/slots/toc"
import type { TOCItemType } from "fumadocs-core/toc"

import { DocsPageActions } from "~/src/presentation/components/custom/docs/docs-page-actions"
import { DocsToc } from "~/src/presentation/components/custom/docs/docs-toc"

const SLOTS = { toc: { main: DocsToc, popover: TOCPopover, provider: TOCProvider } }
const TABLE_OF_CONTENTS_POPOVER = { enabled: false }

type DocsArticleProps = PropsWithChildren<{
  readonly description: ReactNode
  readonly footer?: ReactNode
  readonly title: ReactNode
  readonly toc: TOCItemType[]
  readonly tocTitle?: ReactNode
}>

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
