import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { useEmailVerification } from "~/src/hooks/auth/use-email-verification"
import { useLicenseKey } from "~/src/hooks/license/use-license-key"

import { Spinner } from "~/src/presentation/components/shadcn/spinner"

import { CommandLine } from "~/src/presentation/components/custom/app/command-line"
import { LicenseKeyDelayed } from "~/src/presentation/components/custom/app/license/license-key-delayed"
import { ADDRESS_TAGS } from "~/src/presentation/components/custom/auth/address-tags"

export const GetStartedKey = (props: Pick<ComponentProps<typeof CommandLine>, "onCopy">): JSX.Element => {
  const t = useTranslations()

  const { isDelayed, isRefetching, key, retry } = useLicenseKey()
  const { unconfirmedEmail } = useEmailVerification()

  if (unconfirmedEmail) {
    return (
      <p className="text-body-sm text-pretty text-muted-foreground">
        {t.rich("pages.license.keyAwaitsConfirmation", { ...ADDRESS_TAGS, email: unconfirmedEmail })}
      </p>
    )
  }

  if (isDelayed) {
    return <LicenseKeyDelayed isRefetching={isRefetching} onRetry={retry} />
  }

  if (key) {
    return <CommandLine isCommand={false} value={key} {...props} />
  }

  return (
    <p className="flex items-center gap-2 text-body-sm text-muted-foreground">
      <Spinner />
      {t("pages.license.setup.steps.key.pending")}
    </p>
  )
}
