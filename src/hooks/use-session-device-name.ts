import { useTranslations } from "use-intl/react"

import { sessionDevice } from "~/src/modules/session/session.utils"

export const useSessionDeviceName = () => {
  const t = useTranslations("auth.security.sessions")

  return (session: Parameters<typeof sessionDevice>[0]): string => {
    const { browser, os } = sessionDevice(session)
    if (browser !== undefined && os !== undefined) {
      return t("device", { browser, os })
    }

    return browser ?? os ?? t("unknownDevice")
  }
}
