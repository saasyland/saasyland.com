import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { useVerifyEmailState } from "~/src/hooks/auth/use-verify-email-state"

import { VerifyEmailDescription } from "~/src/presentation/components/custom/auth/verify-email-description"

export const VerifyEmailHeading = (): JSX.Element => {
  const t = useTranslations("pages.auth.verify-email")

  const { status } = useVerifyEmailState()

  return (
    <>
      <h1 className="text-headline-support text-balance text-foreground">{t(`${status}.title`)}</h1>
      <VerifyEmailDescription />
    </>
  )
}
