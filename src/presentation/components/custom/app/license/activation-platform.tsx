import type { JSX } from "react"

import { API_ENDPOINT } from "@saasyland/stack/api"
import { useTranslations } from "use-intl/react"

import type { Activation } from "~/src/presentation/components/custom/app/license/activation-columns"

const platformSchema = API_ENDPOINT.ACTIVATE.request.shape.body.pick({ platform: true })

export const ActivationPlatform = ({ activation }: { readonly activation: Activation }): JSX.Element => {
  const t = useTranslations("pages.license.activations")
  const platform = platformSchema.safeParse(activation.meta).data?.platform

  return <span className="text-sm text-muted-foreground">{t(`platforms.${platform ?? "unknown"}`)}</span>
}
