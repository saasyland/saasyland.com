import type { JSX } from "react"

import { DocsArticlePending } from "~/src/presentation/components/custom/docs/docs-article-pending"
import { DocsContentPending } from "~/src/presentation/components/custom/docs/docs-content-pending"

export const DocsIndexPending = (): JSX.Element => (
  <DocsContentPending>
    <DocsArticlePending hasBreadcrumb={false} />
  </DocsContentPending>
)
