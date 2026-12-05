import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { DOCS_CONTENT_ID } from "~/src/data/navigation.constants"

import { BackHomeLink } from "~/src/presentation/components/custom/back-home-link"
import { ContentPage } from "~/src/presentation/components/custom/content-page"

export const DefaultNotFound = (): JSX.Element => {
  const t = useTranslations("errors.not-found")

  return (
    <ContentPage lead={t("metadata.description")} title={t("title")}>
      <div className="mt-10">
        <BackHomeLink />
      </div>
    </ContentPage>
  )
}

export const DocsNotFound = (): JSX.Element => (
  <main className="[grid-area:main]" id={DOCS_CONTENT_ID}>
    <DefaultNotFound />
  </main>
)
