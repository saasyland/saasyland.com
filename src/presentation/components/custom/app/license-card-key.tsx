import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { useEmailVerification } from "~/src/hooks/use-email-verification"
import { useLicenseKey } from "~/src/hooks/use-license-key"

import { Spinner } from "~/src/presentation/components/shadcn/spinner"

import { ADDRESS_TAGS } from "~/src/presentation/components/custom/address-tags"
import { LicenseKeyDelayed } from "~/src/presentation/components/custom/app/license-key-delayed"
import { LicenseKeyField } from "~/src/presentation/components/custom/app/license-key-field"
import { ReplaceLicenseKeyButton } from "~/src/presentation/components/custom/app/replace-license-key-button"

export const LicenseCardKey = (): JSX.Element => {
  const t = useTranslations()

  const { isDelayed, isRefetching, key, retry } = useLicenseKey()
  const { unconfirmedEmail = "" } = useEmailVerification()

  if (unconfirmedEmail.length > 0) {
    return (
      <p className="rounded-lg border border-dashed border-border px-4 py-3 text-sm text-pretty text-muted-foreground">
        {t.rich("pages.license.keyAwaitsConfirmation", { ...ADDRESS_TAGS, email: unconfirmedEmail })}
      </p>
    )
  }

  if (isDelayed) {
    return <LicenseKeyDelayed isRefetching={isRefetching} onRetry={retry} />
  }

  if (typeof key === "string") {
    return (
      <div className="flex flex-col items-start gap-3">
        <div className="w-full">
          <LicenseKeyField value={key} />
        </div>
        <ReplaceLicenseKeyButton />
      </div>
    )
  }

  return (
    <p className="flex items-center gap-2 text-sm text-muted-foreground">
      <Spinner />
      {t("pages.license.pending")}
    </p>
  )
}
