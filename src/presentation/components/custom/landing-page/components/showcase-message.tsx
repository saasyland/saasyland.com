import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

export const ShowcaseMessage = ({ message }: { readonly message: "empty" | "error" }): JSX.Element => {
  const t = useTranslations("pages.landing.studio.masterclass")

  return <p className="text-body text-pretty text-muted-foreground">{t(message)}</p>
}
