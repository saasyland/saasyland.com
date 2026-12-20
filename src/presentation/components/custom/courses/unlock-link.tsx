import type { JSX } from "react"

import { useLocation, useRouter } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { NOFOLLOW } from "~/src/modules/_core/constants/seo"
import { COURSE_ACCESS_GRANTS } from "~/src/modules/lesson/lesson.access"
import { LESSON_ACCESS } from "~/src/modules/lesson/lesson.constants"
import type { Lesson } from "~/src/modules/lesson/lesson.types"

import { CtaLink } from "~/src/presentation/components/custom/cta-link"

import { ROUTES } from "~/src/routes"

interface UnlockLinkProps {
  readonly access: Lesson["select"]["access"]
  readonly signedIn: boolean
}

export const UnlockLink = ({ access, signedIn }: UnlockLinkProps): JSX.Element => {
  const t = useTranslations()
  const router = useRouter()
  const redirect = useLocation({ select: (location) => location.publicHref })

  if (access === LESSON_ACCESS.ACCOUNT) {
    return (
      <CtaLink variant="primary" rel={NOFOLLOW} search={{ redirect }} to={ROUTES.AUTH.SIGN_UP}>
        {t("pages.courses.lesson.locked.account.cta")}
      </CtaLink>
    )
  }

  return (
    <>
      {COURSE_ACCESS_GRANTS.map(({ key, offer, unlock }) => {
        const purchase = unlock(redirect)
        const label = t("pages.courses.lesson.locked.paid.cta", { offer: t(offer) })

        if (signedIn) {
          return (
            <CtaLink variant="primary" key={key} {...purchase}>
              {label}
            </CtaLink>
          )
        }

        return (
          <CtaLink
            variant="primary"
            key={key}
            rel={NOFOLLOW}
            search={{ redirect: router.buildLocation(purchase).publicHref }}
            to={ROUTES.AUTH.SIGN_UP}
          >
            {label}
          </CtaLink>
        )
      })}
    </>
  )
}
