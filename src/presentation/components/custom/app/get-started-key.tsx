import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { useEmailVerification } from "~/src/hooks/use-email-verification"
import { useLicenseKey } from "~/src/hooks/use-license-key"

import { Spinner } from "~/src/presentation/components/shadcn/spinner"

import { ADDRESS_TAGS } from "~/src/presentation/components/custom/address-tags"
import { CommandLine } from "~/src/presentation/components/custom/app/command-line"
import { LicenseKeyDelayed } from "~/src/presentation/components/custom/app/license-key-delayed"

type GetStartedKeyProps = Pick<ComponentProps<typeof CommandLine>, "onCopy">

export const GetStartedKey = (props: GetStartedKeyProps): JSX.Element => {
  const t = useTranslations()

  const { isDelayed, isRefetching, key, retry } = useLicenseKey()
  const { unconfirmedEmail } = useEmailVerification()

  if (unconfirmedEmail !== undefined) {
    return (
      <p className="text-body-sm text-pretty text-muted-foreground">
        {t.rich("pages.license.keyAwaitsConfirmation", { ...ADDRESS_TAGS, email: unconfirmedEmail })}
      </p>
    )
  }

  if (isDelayed) {
    return <LicenseKeyDelayed isRefetching={isRefetching} onRetry={retry} />
  }

  if (typeof key !== "string") {
    return (
      <p className="flex items-center gap-2 text-body-sm text-muted-foreground">
        <Spinner />
        {t("pages.license.setup.steps.key.pending")}
      </p>
    )
  }

  return <CommandLine isCommand={false} value={key} {...props} />
}
