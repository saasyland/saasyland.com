import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { FEATURE } from "~/src/modules/_core/constants/feature"
import type { Feature } from "~/src/modules/_core/types/feature"

import { Badge } from "~/src/presentation/components/shadcn/badge"

export const FeatureNotOpen = ({ status }: { readonly status: Feature["status"] | undefined }): JSX.Element | undefined => {
  const t = useTranslations("feature-catalogue.status")

  if (status === FEATURE.STATUS.ARRIVING) {
    return (
      <Badge className="ms-2 align-middle" variant="neutral">
        {t("arriving")}
      </Badge>
    )
  }
}
