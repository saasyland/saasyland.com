import type { JSX, ReactNode } from "react"

import { DocsBody, DocsDescription, DocsPage, DocsTitle } from "@fumadocs/base-ui/layouts/docs/page"
import { createClientLoader } from "fumadocs-mdx/runtime/browser"
import { ChevronRight } from "lucide-react"
import { CHANGELOG_DAY_PAGES } from "virtual:changelog-days"

import type { ChangelogDayPage } from "~/src/integrations/fumadocs/fumadocs.docs"

import { mdxComponents } from "~/src/presentation/components/custom/mdx"

const TABLE_OF_CONTENTS = { enabled: false }
const BREADCRUMB = { enabled: false }

type ChangelogDayProps = Pick<ChangelogDayPage, "changelog" | "description" | "footer" | "section" | "title">

const ChangelogDay = ({
  changelog,
  children,
  description,
  footer,
  section,
  title,
}: ChangelogDayProps & { readonly children: ReactNode }) => (
  <>
    <div className="hidden" id="nd-toc-column" />
    <DocsPage breadcrumb={BREADCRUMB} footer={footer} tableOfContent={TABLE_OF_CONTENTS} tableOfContentPopover={TABLE_OF_CONTENTS} toc={[]}>
      <div className="flex items-center gap-1.5 text-sm text-fd-muted-foreground">
        {section !== undefined && (
          <>
            <span className="truncate">{section}</span>
            <ChevronRight aria-hidden className="size-3.5 shrink-0" />
          </>
        )}
        <a className="truncate font-medium text-fd-primary" href={changelog.url}>
          {changelog.name}
        </a>
      </div>
      <DocsTitle>{title}</DocsTitle>
      <DocsDescription>{description}</DocsDescription>
      <DocsBody>{children}</DocsBody>
    </DocsPage>
  </>
)

export const changelogDay = createClientLoader(CHANGELOG_DAY_PAGES, {
  component: ({ default: Mdx }, props: ChangelogDayProps): JSX.Element => (
    <ChangelogDay {...props}>
      <Mdx components={mdxComponents} />
    </ChangelogDay>
  ),
  id: "changelog-days",
})
