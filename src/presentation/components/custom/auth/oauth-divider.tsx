import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

export const OAuthDivider = (): JSX.Element => {
  const t = useTranslations("auth.oauth")

  return (
    <div className="flex items-center gap-4">
      <span aria-hidden className="h-px flex-1 bg-border" />
      <span className="text-body-sm text-muted-foreground">{t("or")}</span>
      <span aria-hidden className="h-px flex-1 bg-border" />
    </div>
  )
}
