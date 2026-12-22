import { useTranslations } from "use-intl/react"

import type { Session } from "~/src/modules/session/session.types"
import { sessionDevice } from "~/src/modules/session/session.utils"

export const useSessionDeviceName = () => {
  const t = useTranslations("auth.security.sessions")

  return (session: Pick<Session["select"], "userAgent">): string => {
    const { browser, os } = sessionDevice(session)
    if (browser.length === 0 && os.length === 0) {
      return t("unknownDevice")
    }

    if (browser.length === 0) {
      return os
    }

    if (os.length === 0) {
      return browser
    }

    return t("device", { browser, os })
  }
}
