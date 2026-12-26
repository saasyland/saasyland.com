import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { MotionProvider } from "~/src/providers/motion-provider"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { catalogueStructuredData } from "~/src/modules/course/course.utils"
import { catalogueQuery } from "~/src/modules/course/use-cases/get-catalogue"

import { NEWSLETTER_SENDING } from "~/src/data/newsletter"

import { CourseCard } from "~/src/presentation/components/custom/courses/course-card"
import { FeaturedCourseCard } from "~/src/presentation/components/custom/courses/featured-course-card"
import { StructuredData } from "~/src/presentation/components/custom/document/structured-data"
import { HighlightGroup } from "~/src/presentation/components/custom/highlight/highlight-group"

const route = getRouteApi("/_site/_marketing/courses/")

export const CatalogueCourses = (): JSX.Element => {
  const t = useTranslations("pages.courses")
  const locale = getCurrentLocale()

  const { data } = useSuspenseQuery(catalogueQuery({ locale }))
  const { metadata } = route.useLoaderData()

  const { courses } = data
  const [featured, ...others] = courses

  if (featured) {
    return (
      <>
        <StructuredData data={catalogueStructuredData({ ...metadata, breadcrumb: t("course.breadcrumb"), courses, locale })} />
        <MotionProvider>
          <HighlightGroup className="mt-14 grid gap-6 md:mt-20 md:grid-cols-2" element="ul" name="courses-highlight">
            <FeaturedCourseCard course={featured} />
            {others.map((course) => (
              <CourseCard course={course} key={course.id} />
            ))}
          </HighlightGroup>
        </MotionProvider>
      </>
    )
  }

  return (
    <div className="mt-14 border-y border-border py-10 md:mt-20">
      <h2 className="text-title text-balance text-foreground">{t("catalogue.empty.title")}</h2>
      <p className="mt-2 max-w-2xl text-body text-pretty text-muted-foreground">
        {t("catalogue.empty.body", { sending: NEWSLETTER_SENDING })}
      </p>
    </div>
  )
}
