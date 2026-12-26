import type { JSX } from "react"

import { useQueryClient } from "@tanstack/react-query"
import { Link, useLocation } from "@tanstack/react-router"
import { MailWarning } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { refreshUserData } from "~/src/integrations/better-auth/auth.session"
import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { useEmailConfirmed } from "~/src/hooks/use-email-confirmed"
import { useEmailVerification } from "~/src/hooks/use-email-verification"

import { ADDRESS_TAGS } from "~/src/presentation/components/custom/auth/address-tags"
import { LockedLessonPanel } from "~/src/presentation/components/custom/courses/locked-lesson-panel"
import { LockedLessonResend } from "~/src/presentation/components/custom/courses/locked-lesson-resend"

import { LOCKED_LESSON_LINK_CLASS } from "~/src/presentation/styles/classes/courses"

import { ROUTES } from "~/src/routes"

export const LockedLessonConfirm = (): JSX.Element => {
  const t = useTranslations("pages.courses.lesson.locked.confirm")
  const queryClient = useQueryClient()
  const redirect = useLocation({ select: (location) => location.publicHref })

  const { unconfirmedEmail = "" } = useEmailVerification()
  const hasEmail = unconfirmedEmail !== ""

  useEmailConfirmed({
    isUnconfirmed: true,

    onConfirmed: () => {
      void refreshUserData(queryClient)
    },
  })

  return (
    <LockedLessonPanel
      body={hasEmail ? t.rich("body", { ...ADDRESS_TAGS, email: unconfirmedEmail }) : t("bodyWithoutEmail")}
      icon={<MailWarning className="size-4" strokeWidth={2.25} />}
      title={t("title")}
    >
      {hasEmail && <LockedLessonResend email={unconfirmedEmail} />}
      <Link className={cn("mt-2 text-body-sm", LOCKED_LESSON_LINK_CLASS)} search={{ redirect }} to={ROUTES.AUTH.VERIFY_EMAIL}>
        {t("change")}
      </Link>
    </LockedLessonPanel>
  )
}
