import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { catalogueQuery } from "~/src/modules/course/use-cases/get-catalogue"

import { useCourseAccessNames } from "~/src/hooks/courses/use-course-access-names"

import { CourseLicenseLink } from "~/src/presentation/components/custom/courses/course-license-link"
import { SignInInstead } from "~/src/presentation/components/custom/courses/sign-in-instead"

export const CoursesCompleteBand = (): JSX.Element | undefined => {
  const t = useTranslations("pages.courses.course.unlock")

  const { offer } = useCourseAccessNames()
  const { data } = useSuspenseQuery(catalogueQuery({ locale: getCurrentLocale() }))

  const { courses, viewer } = data
  if (viewer.unlocked || viewer.mustConfirmEmail || !courses.some((course) => course.paid > 0)) {
    return
  }

  return (
    <aside className="mt-6 flex flex-col gap-8 overflow-hidden rounded-lg border border-ring/30 bg-radial-[ellipse_at_0%_0%] from-ring/14 via-card via-60% to-card p-8 md:flex-row md:items-center md:justify-between md:p-12">
      <div className="max-w-2xl">
        <h2 className="text-headline-support text-balance text-foreground">{t("title", { offer })}</h2>
        <p className="mt-3 text-body text-pretty text-muted-foreground">{t("body", { offer })}</p>
      </div>
      <div className="flex shrink-0 flex-col items-start gap-4 md:items-stretch">
        <div className="flex flex-col gap-3 [&>a]:w-full">
          <CourseLicenseLink signedIn={viewer.signedIn} />
        </div>
        {!viewer.signedIn && <SignInInstead className="md:text-center" />}
      </div>
    </aside>
  )
}
