import { useTranslations } from "use-intl/react"

import type { Session } from "~/src/modules/session/session.types"
import { sessionDevice } from "~/src/modules/session/session.utils"

export const useSessionDeviceName = () => {
  const t = useTranslations("auth.security.sessions")

  return (session: Pick<Session["select"], "userAgent">): string => {
    const { browser, os } = sessionDevice(session)
    if (browser === "" && os === "") {
      return t("unknownDevice")
    }

    if (browser === "") {
      return os
    }

    if (os === "") {
      return browser
    }

    return t("device", { browser, os })
  }
}
