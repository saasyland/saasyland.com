import { type JSX, useState } from "react"

import { useTranslations } from "use-intl/react"

import { sendVerificationEmailMutation } from "~/src/modules/verification/use-cases/send-verification-email"

import { useAuthRedirect } from "~/src/hooks/use-auth-redirect"
import { useEmailLinkResend } from "~/src/hooks/use-email-link-resend"

import { Button } from "~/src/presentation/components/shadcn/button"

import { ChangeEmailForm } from "~/src/presentation/components/custom/auth/change-email-form"
import { ResendLinkButton } from "~/src/presentation/components/custom/auth/resend-link-button"
import { ResendLinkStatus } from "~/src/presentation/components/custom/auth/resend-link-status"

import { ROUTES } from "~/src/routes"

export const EmailVerificationActions = ({ email }: { readonly email: string }): JSX.Element => {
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
    <form
      className="flex flex-col gap-3"
      method="post"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        resend.send({ callbackURL: hrefWithRedirect(ROUTES.AUTH.CALLBACK), email })
      }}
    >
      <div className="flex flex-wrap items-center gap-3">
        <ResendLinkButton cooldownSeconds={resend.cooldownSeconds} isPending={resend.isPending}>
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
    </form>
  )
}
