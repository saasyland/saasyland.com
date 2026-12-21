import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { sendVerificationEmailMutation } from "~/src/modules/verification/use-cases/send-verification-email"

import { useAuthRedirect } from "~/src/hooks/use-auth-redirect"
import { useEmailLinkResend } from "~/src/hooks/use-email-link-resend"

import { ResendLinkButton } from "~/src/presentation/components/custom/auth/resend-link-button"
import { ResendLinkStatus } from "~/src/presentation/components/custom/auth/resend-link-status"

import { ROUTES } from "~/src/routes"

export const LockedLessonResend = ({ email }: { readonly email: string }): JSX.Element => {
  const t = useTranslations("pages.courses.lesson.locked.confirm")

  const { hrefWithRedirect } = useAuthRedirect()
  const { cooldownSeconds, isPending, outcome, send } = useEmailLinkResend(sendVerificationEmailMutation)

  return (
    <div className="mt-6 flex flex-col items-center gap-3">
      <ResendLinkButton
        cooldownSeconds={cooldownSeconds}
        isPending={isPending}
        onPress={() => {
          send({ callbackURL: hrefWithRedirect(ROUTES.AUTH.CALLBACK), email })
        }}
      >
        {t("resend")}
      </ResendLinkButton>
      <ResendLinkStatus accountKnown outcome={outcome} />
    </div>
  )
}
