import type { JSX } from "react"

import { linkOptions, useLocation, useRouter } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { SEO } from "~/src/modules/_core/constants/seo"
import { LICENSE } from "~/src/modules/license/license.constants"

import { useCourseAccessNames } from "~/src/hooks/courses/use-course-access-names"

import { CtaLink } from "~/src/presentation/components/custom/navigation/cta-link"

import { ROUTES } from "~/src/routes"

export const CourseLicenseLink = ({ signedIn }: { readonly signedIn: boolean }): JSX.Element => {
  const t = useTranslations("pages.courses.lesson.locked.paid")
  const router = useRouter()
  const redirect = useLocation({ select: (location) => location.publicHref })

  const { offer } = useCourseAccessNames()
  const purchase = linkOptions({ search: { redirect, tier: LICENSE.OFFERED_COURSE_TIER }, to: ROUTES.APP.LICENSE })

  if (signedIn) {
    return (
      <CtaLink variant="primary" {...purchase}>
        {t("cta", { offer })}
      </CtaLink>
    )
  }

  return (
    <CtaLink variant="primary" rel={SEO.NOFOLLOW} search={{ redirect: router.buildLocation(purchase).publicHref }} to={ROUTES.AUTH.SIGN_UP}>
      {t("cta", { offer })}
    </CtaLink>
  )
}
