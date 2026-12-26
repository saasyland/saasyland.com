import { type JSX, useState } from "react"

import { Eye, EyeOff } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { maskLicenseKey } from "~/src/modules/license/license.key-mask"

import { Toggle } from "~/src/presentation/components/shadcn/toggle"

import { CopyButton } from "~/src/presentation/components/custom/copy-button/copy-button"

export const LicenseKeyField = ({ value }: { readonly value: string }): JSX.Element => {
  const t = useTranslations("pages.license")
  const [isRevealed, setIsRevealed] = useState(false)

  return (
    <div className="flex min-w-0 items-center gap-1 rounded-md border border-border bg-muted/40 py-1.5 pr-1.5 pl-3">
      <code aria-label={t("issued")} className="min-w-0 flex-1 overflow-x-auto font-mono text-sm whitespace-nowrap text-foreground">
        {isRevealed ? value : maskLicenseKey(value)}
      </code>
      <Toggle aria-label={t("reveal")} isSelected={isRevealed} onChange={setIsRevealed} size="sm">
        {isRevealed ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
      </Toggle>
      <CopyButton copiedLabel={t("copy.copied")} copyLabel={t("copy.key")} value={value} />
    </div>
  )
}
