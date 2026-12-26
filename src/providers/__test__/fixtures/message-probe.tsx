import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

export const MessageProbe = ({ message }: { readonly message: "errors.global.title" | "pages.landing.metadata.title" }): JSX.Element => {
  const t = useTranslations()

  return <span>{t(message)}</span>
}
