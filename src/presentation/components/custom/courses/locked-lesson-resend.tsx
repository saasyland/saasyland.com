import type { JSX } from "react"

import { useRouter } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import type { User } from "~/src/modules/user/user.types"
import { sendVerificationEmailMutation } from "~/src/modules/verification/use-cases/send-verification-email"

import { useEmailLinkResend } from "~/src/hooks/auth/use-email-link-resend"

import { ResendLinkButton } from "~/src/presentation/components/custom/auth/resend-link-button"
import { ResendLinkStatus } from "~/src/presentation/components/custom/auth/resend-link-status"

import { ROUTES } from "~/src/routes"

export const LockedLessonResend = ({ email }: { readonly email: User["select"]["email"] }): JSX.Element => {
  const t = useTranslations("pages.courses.lesson.locked.confirm")

  const router = useRouter()
  const { cooldownSeconds, isPending, outcome, send } = useEmailLinkResend(sendVerificationEmailMutation)

  return (
    <div className="mt-6 flex flex-col items-center gap-3">
      <ResendLinkButton
        cooldownSeconds={cooldownSeconds}
        isPending={isPending}
        onPress={() => {
          send({ callbackURL: router.buildLocation({ to: ROUTES.AUTH.CALLBACK }).publicHref, email })
        }}
      >
        {t("resend")}
      </ResendLinkButton>
      <ResendLinkStatus accountKnown outcome={outcome} />
    </div>
  )
}
