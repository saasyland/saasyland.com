import { type JSX, useSyncExternalStore } from "react"

import { useTranslations } from "use-intl/react"

const subscribeToConnection = (onChange: () => void): (() => void) => {
  globalThis.addEventListener("offline", onChange)
  globalThis.addEventListener("online", onChange)

  return () => {
    globalThis.removeEventListener("offline", onChange)
    globalThis.removeEventListener("online", onChange)
  }
}

const isBrowserOffline = (): boolean => !navigator.onLine

const isServerOffline = (): boolean => false

export const OfflineBanner = (): JSX.Element | undefined => {
  const t = useTranslations("components.custom.offline-banner")
  const isOffline = useSyncExternalStore(subscribeToConnection, isBrowserOffline, isServerOffline)

  if (!isOffline) {
    return
  }

  return (
    <output className="sticky top-0 z-100 block w-full bg-amber-500/15 px-4 py-2 text-center text-sm text-foreground backdrop-blur-sm">
      {t("message")}
    </output>
  )
}
