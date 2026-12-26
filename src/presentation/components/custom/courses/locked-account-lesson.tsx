import type { JSX, ReactNode } from "react"

import { useLocation } from "@tanstack/react-router"
import { Lock } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { NOFOLLOW } from "~/src/modules/_core/constants/seo"

import { LockedLessonPanel } from "~/src/presentation/components/custom/courses/locked-lesson-panel"
import { SignInLink } from "~/src/presentation/components/custom/courses/sign-in-link"
import { CtaLink } from "~/src/presentation/components/custom/navigation/cta-link"

import { ROUTES } from "~/src/routes"

const SIGN_IN_TAGS = {
  link: (chunks: ReactNode) => <SignInLink>{chunks}</SignInLink>,
}

export const LockedAccountLesson = (): JSX.Element => {
  const t = useTranslations("pages.courses.lesson.locked.account")
  const redirect = useLocation({ select: (location) => location.publicHref })

  return (
    <LockedLessonPanel body={t("body")} icon={<Lock className="size-4" strokeWidth={2.25} />} title={t("title")}>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <CtaLink variant="primary" rel={NOFOLLOW} search={{ redirect }} to={ROUTES.AUTH.SIGN_UP}>
          {t("cta")}
        </CtaLink>
      </div>
      <p className="mt-4 text-body-sm text-muted-foreground">{t.rich("signIn", SIGN_IN_TAGS)}</p>
    </LockedLessonPanel>
  )
}
