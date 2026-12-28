import type { JSX } from "react"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"

import { DefaultNotFound } from "~/src/presentation/components/custom/page/default-not-found"

export const DocsNotFound = (): JSX.Element => (
  <main className="[grid-area:main]" id={ELEMENT_IDS.DOCS_CONTENT}>
    <DefaultNotFound />
  </main>
)
