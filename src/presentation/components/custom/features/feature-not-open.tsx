import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { FEATURE_STATUS, type FeatureStatus } from "~/src/data/navigation.constants"

import { Badge } from "~/src/presentation/components/shadcn/badge"

export const FeatureNotOpen = ({ status }: { readonly status: FeatureStatus | undefined }): JSX.Element | undefined => {
  const t = useTranslations("feature-catalogue.status")

  if (status !== FEATURE_STATUS.ARRIVING) {
    return
  }

  return (
    <Badge className="ms-2 align-middle" variant="neutral">
      {t("arriving")}
    </Badge>
  )
}
