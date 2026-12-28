import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { Building2 } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { businessLogoPath } from "~/src/modules/business-profile/business-profile.utils"
import { businessProfileQuery } from "~/src/modules/business-profile/use-cases/get-business-profile"

export const BusinessLogoPreview = (): JSX.Element => {
  const t = useTranslations("pages.admin.settings.logo")

  const { logo, name } = useSuspenseQuery(businessProfileQuery).data

  if (logo) {
    return (
      <img alt={t("preview", { name })} className="max-h-full max-w-full object-contain" decoding="async" src={businessLogoPath(logo)} />
    )
  }

  return <Building2 aria-hidden className="size-8 text-muted-foreground" />
}
