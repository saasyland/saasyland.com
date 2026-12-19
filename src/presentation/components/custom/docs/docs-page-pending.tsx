import type { JSX } from "react"

import { DocsArticlePending } from "~/src/presentation/components/custom/docs/docs-article-pending"
import { DocsContentPending } from "~/src/presentation/components/custom/docs/docs-content-pending"

export const DocsPagePending = (): JSX.Element => (
  <DocsContentPending>
    <DocsArticlePending hasBreadcrumb />
  </DocsContentPending>
)
