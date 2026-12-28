import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { useIsOffline } from "~/src/hooks/browser/use-is-offline"

export const OfflineBanner = (): JSX.Element | undefined => {
  const t = useTranslations("components.custom.offline-banner")
  const isOffline = useIsOffline()

  if (isOffline) {
    return (
      <output className="sticky top-0 z-100 block w-full bg-amber-500/15 px-4 py-2 text-center text-sm text-foreground backdrop-blur-sm">
        {t("message")}
      </output>
    )
  }
}
