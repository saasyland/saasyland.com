import type { JSX } from "react"

import type { models } from "@polar-sh/sdk/2026-10"
import { useTranslations } from "use-intl/react"

import { licenseZodSchemas } from "~/src/modules/license/license.zod"

export const ActivationPlatform = ({ activation }: { readonly activation: models.LicenseKeyActivationBase }): JSX.Element => {
  const t = useTranslations("pages.license.activations")
  const platform = licenseZodSchemas.activationPlatform.safeParse(activation.meta).data?.platform

  return <span className="text-sm text-muted-foreground">{t(`platforms.${platform ?? "unknown"}`)}</span>
}
