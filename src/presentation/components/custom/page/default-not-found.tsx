import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { BackHomeLink } from "~/src/presentation/components/custom/navigation/back-home-link"
import { ContentPage } from "~/src/presentation/components/custom/page/content-page"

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
