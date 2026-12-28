import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { catalogueQuery } from "~/src/modules/course/use-cases/get-catalogue"

import { useCourseAccessNames } from "~/src/hooks/courses/use-course-access-names"

import { pageHead } from "~/src/lib/seo/page-head"

import { CatalogueCourses } from "~/src/presentation/components/custom/courses/catalogue-courses"
import { CataloguePending } from "~/src/presentation/components/custom/courses/catalogue-pending"
import { CoursesCompleteBand } from "~/src/presentation/components/custom/courses/courses-complete-band"

import { SECTION_CLASSES } from "~/src/presentation/styles/classes/page"

const CoursesPage = (): JSX.Element => {
  const t = useTranslations("pages.courses")

  const { offer } = useCourseAccessNames()

  return (
    <section className="relative isolate overflow-hidden">
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-176 bg-radial-[ellipse_70%_60%_at_15%_0%] from-ring/12 to-transparent" />
      <div className={SECTION_CLASSES.CONTAINER}>
        <h1 className="max-w-[20ch] text-headline-peak text-balance text-foreground">{t("catalogue.title")}</h1>
        <p className="mt-6 max-w-2xl text-lead text-pretty text-muted-foreground">{t("catalogue.description", { offer })}</p>

        <CatalogueCourses />
        <CoursesCompleteBand />
      </div>
    </section>
  )
}

export const Route = createFileRoute("/_site/_marketing/courses/")({
  component: CoursesPage,

  loader: async ({ context }) => {
    const { courses } = await context.queryClient.query(catalogueQuery({ locale: getCurrentLocale() }))

    return { metadata: { isNoindex: courses.length === 0 } }
  },

  head: pageHead,
  pendingComponent: CataloguePending,
  staticData: { namespace: NAMESPACES.PAGES.COURSES.INDEX },
})
