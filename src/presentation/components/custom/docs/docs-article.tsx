import type { JSX, PropsWithChildren, ReactNode } from "react"

import type { TOCItemType } from "fumadocs-core/toc"
import { DocsBody, DocsDescription, DocsPage, DocsTitle } from "fumadocs-ui/layouts/docs/page"
import { TOCPopover, TOCProvider } from "fumadocs-ui/layouts/docs/page/slots/toc"
import { useTranslations } from "use-intl/react"

import { DocsPageActions } from "~/src/presentation/components/custom/docs/docs-page-actions"
import { DocsToc } from "~/src/presentation/components/custom/docs/docs-toc"
import { InlineTableOfContents } from "~/src/presentation/components/custom/navigation/inline-table-of-contents"

const SLOTS = { toc: { main: DocsToc, popover: TOCPopover, provider: TOCProvider } }
const TABLE_OF_CONTENTS_POPOVER = { enabled: false }

interface DocsArticleProps extends PropsWithChildren {
  readonly description: ReactNode
  readonly footer?: ReactNode
  readonly title: ReactNode
  readonly toc: TOCItemType[]
  readonly tocTitle?: ReactNode
}

export const DocsArticle = ({ children, description, footer, title, toc, tocTitle }: DocsArticleProps): JSX.Element => {
  const t = useTranslations("fumadocs")

  return (
    <>
      <div className="hidden" id="nd-toc-column" />
      <DocsPage
        slots={SLOTS}
        tableOfContent={{ enabled: toc.length > 0, header: tocTitle }}
        tableOfContentPopover={TABLE_OF_CONTENTS_POPOVER}
        toc={toc}
      >
        <DocsTitle>{title}</DocsTitle>
        <DocsDescription className="mb-0">{description}</DocsDescription>
        <DocsPageActions />
        {toc.length > 0 && (
          <InlineTableOfContents className="xl:hidden" items={toc}>
            {tocTitle ?? t("tableOfContents")}
          </InlineTableOfContents>
        )}
        <DocsBody>{children}</DocsBody>
        {footer}
      </DocsPage>
    </>
  )
}
