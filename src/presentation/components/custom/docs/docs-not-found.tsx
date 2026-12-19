import type { JSX } from "react"

import { DOCS_CONTENT_ID } from "~/src/presentation/theme/layout"

import { DefaultNotFound } from "~/src/presentation/components/custom/default-not-found"

export const DocsNotFound = (): JSX.Element => (
  <main className="[grid-area:main]" id={DOCS_CONTENT_ID}>
    <DefaultNotFound />
  </main>
)
