import type { JSX } from "react"

import { DOCS_CONTENT_ID } from "~/src/modules/_core/constants/element-ids"

import { DefaultNotFound } from "~/src/presentation/components/custom/page/default-not-found"

export const DocsNotFound = (): JSX.Element => (
  <main className="[grid-area:main]" id={DOCS_CONTENT_ID}>
    <DefaultNotFound />
  </main>
)
