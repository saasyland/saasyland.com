import type { JSX } from "react"

import { useQuery } from "@tanstack/react-query"
import { KeyRound } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { currentLicenseKeyQuery } from "~/src/modules/license/use-cases/get-current-license-key"

import { copyText } from "~/src/lib/copy-text"

import { PaletteItem } from "~/src/presentation/components/custom/command-palette/palette-item"

export const LicenseKeyCommand = (): JSX.Element | undefined => {
  const t = useTranslations("components.custom.license-key-command")

  const key = useQuery(currentLicenseKeyQuery).data?.key

  if (typeof key === "string") {
    return (
      <PaletteItem
        entry={{ detail: t("copyKeyDetail"), icon: KeyRound, title: t("copyKey") }}
        id="copy-licence-key"
        onAction={() => {
          void copyText({ copied: t("keyCopied"), failed: t("copyFailed"), text: key })
        }}
      />
    )
  }
}
