import type { JSX } from "react"

import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"

import { HighlightContent } from "~/src/presentation/components/custom/highlight/highlight-content"
import { HighlightItem } from "~/src/presentation/components/custom/highlight/highlight-item"
import { NoteFacts } from "~/src/presentation/components/custom/landing-page/note-facts"
import { NoteTitleLink } from "~/src/presentation/components/custom/landing-page/note-title-link"

export const LatestNote = ({ post }: { readonly post: Fumadocs["blogPostSummary"] }): JSX.Element => (
  <HighlightItem className="group" id={post.url}>
    <HighlightContent className="px-4 py-6 lg:px-5">
      <NoteFacts post={post} />
      <h4 className="mt-2 text-title text-balance text-foreground">
        <NoteTitleLink post={post} />
      </h4>
      {post.summary && (
        <p className="mt-2 line-clamp-2 text-body-sm text-pretty text-muted-foreground transition-colors duration-400 ease-exp group-hover:text-foreground">
          {post.summary}
        </p>
      )}
    </HighlightContent>
  </HighlightItem>
)
