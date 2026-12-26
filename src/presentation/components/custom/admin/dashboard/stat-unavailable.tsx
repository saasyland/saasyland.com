import type { JSX } from "react"

import type { ErrorComponentProps } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { isStaleBuildError } from "~/src/lib/browser/stale-build"

export const StatUnavailable = ({ error }: ErrorComponentProps): JSX.Element => {
  if (isStaleBuildError(error)) {
    throw error
  }

  const t = useTranslations("pages.admin.dashboard.unavailable")

  return (
    <dd className="text-body-sm text-muted-foreground">
      <output>{t("stat")}</output>
    </dd>
  )
}
