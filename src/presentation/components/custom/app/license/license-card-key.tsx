import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { useEmailVerification } from "~/src/hooks/auth/use-email-verification"
import { useLicenseKey } from "~/src/hooks/license/use-license-key"

import { Spinner } from "~/src/presentation/components/shadcn/spinner"

import { LicenseKeyDelayed } from "~/src/presentation/components/custom/app/license/license-key-delayed"
import { LicenseKeyField } from "~/src/presentation/components/custom/app/license/license-key-field"
import { ReplaceLicenseKeyButton } from "~/src/presentation/components/custom/app/license/replace-license-key-button"
import { ADDRESS_TAGS } from "~/src/presentation/components/custom/auth/address-tags"

export const LicenseCardKey = (): JSX.Element => {
  const t = useTranslations()

  const { isDelayed, isRefetching, key, retry } = useLicenseKey()
  const { unconfirmedEmail } = useEmailVerification()

  if (unconfirmedEmail) {
    return (
      <p className="rounded-lg border border-dashed border-border px-4 py-3 text-sm text-pretty text-muted-foreground">
        {t.rich("pages.license.keyAwaitsConfirmation", { ...ADDRESS_TAGS, email: unconfirmedEmail })}
      </p>
    )
  }

  if (isDelayed) {
    return <LicenseKeyDelayed isRefetching={isRefetching} onRetry={retry} />
  }

  if (key) {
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
