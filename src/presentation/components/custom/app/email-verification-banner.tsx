import { type JSX, useState } from "react"

import { useQueryClient } from "@tanstack/react-query"
import { CircleCheck } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { refreshUserData } from "~/src/integrations/better-auth/auth.session"

import { useEmailConfirmed } from "~/src/hooks/use-email-confirmed"
import { useEmailVerification } from "~/src/hooks/use-email-verification"

import { EmailVerificationBannerUnconfirmed } from "~/src/presentation/components/custom/app/email-verification-banner-unconfirmed"

export const EmailVerificationBanner = (): JSX.Element | undefined => {
  const t = useTranslations("components.custom.email-verification-banner")
  const queryClient = useQueryClient()

  const [confirmedHere, setConfirmedHere] = useState(false)

  const { unconfirmedEmail = "" } = useEmailVerification()
  useEmailConfirmed({
    onConfirmed: () => {
      setConfirmedHere(true)
      void refreshUserData(queryClient)
    },
  })

  if (unconfirmedEmail.length > 0) {
    return <EmailVerificationBannerUnconfirmed email={unconfirmedEmail} />
  }

  if (!confirmedHere) {
    return
  }

  return (
    <output className="mb-6 flex items-center gap-3 rounded-lg border border-border bg-card px-5 py-4 text-body-sm text-foreground md:mb-8">
      <CircleCheck aria-hidden className="size-4 shrink-0 text-ring" strokeWidth={2.25} />
      {t("confirmed")}
    </output>
  )
}
