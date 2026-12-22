import type { JSX } from "react"

import { useQueryClient } from "@tanstack/react-query"
import { Link, useLocation } from "@tanstack/react-router"
import { MailWarning } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { refreshUserData } from "~/src/integrations/better-auth/auth.session"

import { useEmailConfirmed } from "~/src/hooks/use-email-confirmed"
import { useEmailVerification } from "~/src/hooks/use-email-verification"

import { cn } from "~/src/lib/cn"

import { ADDRESS_TAGS } from "~/src/presentation/components/custom/address-tags"
import { LOCKED_LESSON_LINK_CLASS } from "~/src/presentation/components/custom/courses/course-styles"
import { LockedLessonPanel } from "~/src/presentation/components/custom/courses/locked-lesson-panel"
import { LockedLessonResend } from "~/src/presentation/components/custom/courses/locked-lesson-resend"

import { ROUTES } from "~/src/routes"

export const LockedLessonConfirm = (): JSX.Element => {
  const t = useTranslations("pages.courses.lesson.locked.confirm")
  const queryClient = useQueryClient()
  const redirect = useLocation({ select: (location) => location.publicHref })

  const { unconfirmedEmail = "" } = useEmailVerification()
  const hasEmail = unconfirmedEmail.length > 0

  useEmailConfirmed({
    isUnconfirmed: true,

    onConfirmed: () => {
      void refreshUserData(queryClient)
    },
  })

  return (
    <LockedLessonPanel
      body={hasEmail ? t.rich("body", { ...ADDRESS_TAGS, email: unconfirmedEmail }) : t("bodyWithoutEmail")}
      icon={<MailWarning />}
      title={t("title")}
    >
      {hasEmail && <LockedLessonResend email={unconfirmedEmail} />}
      <Link className={cn("mt-2 text-body-sm", LOCKED_LESSON_LINK_CLASS)} search={{ redirect }} to={ROUTES.AUTH.VERIFY_EMAIL}>
        {t("change")}
      </Link>
    </LockedLessonPanel>
  )
}
