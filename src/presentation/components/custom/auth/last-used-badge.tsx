import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { Badge } from "~/src/presentation/components/shadcn/badge"

export const LastUsedBadge = (): JSX.Element => {
  const t = useTranslations("auth.oauth")

  return <Badge className="ml-auto">{t("lastUsed")}</Badge>
}
