import type { JSX } from "react"

import { noop, useQuery } from "@tanstack/react-query"
import { KeyRound } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { currentLicenseKeyQuery } from "~/src/modules/license/use-cases/get-current-license-key"

import { PaletteItem } from "~/src/presentation/components/custom/command-palette"

export const LicenseKeyCommand = ({ onClose }: { readonly onClose: () => void }): JSX.Element | undefined => {
  const t = useTranslations("components.custom.license-key-command")

  const key = useQuery(currentLicenseKeyQuery).data?.key

  if (typeof key !== "string") {
    return
  }

  return (
    <PaletteItem
      entry={{ detail: t("copyKeyDetail"), icon: KeyRound, title: t("copyKey") }}
      id="copy-licence-key"
      onAction={() => {
        onClose()
        navigator.clipboard.writeText(key).then(
          () => toast.success(t("keyCopied")),
          () => toast.error(t("copyFailed")),
        )
      }}
      onPreload={noop}
    />
  )
}
