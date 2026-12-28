import { type JSX, useState } from "react"

import { useTranslations } from "use-intl/react"

import type { User } from "~/src/modules/user/user.types"
import { sendVerificationEmailMutation } from "~/src/modules/verification/use-cases/send-verification-email"

import { useAuthRedirect } from "~/src/hooks/auth/use-auth-redirect"
import { useEmailLinkResend } from "~/src/hooks/auth/use-email-link-resend"

import { Button } from "~/src/presentation/components/shadcn/button"

import { ChangeEmailForm } from "~/src/presentation/components/custom/auth/change-email-form"
import { ResendLinkButton } from "~/src/presentation/components/custom/auth/resend-link-button"
import { ResendLinkStatus } from "~/src/presentation/components/custom/auth/resend-link-status"

import { ROUTES } from "~/src/routes"

export const EmailVerificationActions = ({ email }: { readonly email: User["select"]["email"] }): JSX.Element => {
  const t = useTranslations("components.custom.email-verification-banner")
  const [isChanging, setIsChanging] = useState(false)

  const { hrefWithRedirect } = useAuthRedirect()
  const resend = useEmailLinkResend(sendVerificationEmailMutation)

  if (isChanging) {
    return (
      <ChangeEmailForm
        onDone={() => {
          setIsChanging(false)
        }}
      />
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <ResendLinkButton
          cooldownSeconds={resend.cooldownSeconds}
          isPending={resend.isPending}
          onPress={() => {
            resend.send({ callbackURL: hrefWithRedirect(ROUTES.AUTH.CALLBACK), email })
          }}
        >
          {t("resend")}
        </ResendLinkButton>
        <Button
          className="h-11 px-4 text-body-sm"
          onPress={() => {
            setIsChanging(true)
          }}
          variant="ghost"
        >
          {t("change")}
        </Button>
      </div>
      <ResendLinkStatus accountKnown outcome={resend.outcome} />
    </div>
  )
}
