import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { CtaLink } from "~/src/presentation/components/custom/navigation/cta-link"

import { ROUTES } from "~/src/routes"

export const BackHomeLink = (): JSX.Element => {
  const t = useTranslations("common")

  return (
    <CtaLink variant="primary" to={ROUTES.HOME}>
      {t("backHome")}
    </CtaLink>
  )
}
