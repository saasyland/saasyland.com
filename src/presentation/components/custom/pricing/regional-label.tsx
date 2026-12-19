import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { RegionalText } from "~/src/presentation/components/custom/pricing/regional-text"

export const RegionalLabel = (): JSX.Element => {
  const t = useTranslations("components.custom.pricing")

  return <RegionalText className="pv-regional basis-full text-label text-ring uppercase" text={t("regional.label")} />
}
