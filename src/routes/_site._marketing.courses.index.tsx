import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { MotionProvider } from "~/src/providers/motion-provider"

import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { ROBOTS } from "~/src/modules/_core/constants/seo"
import { catalogueStructuredData } from "~/src/modules/course/course.utils"
import { catalogueQuery } from "~/src/modules/course/use-cases/get-catalogue"
import { LESSON_ACCESS } from "~/src/modules/lesson/lesson.constants"

import { useCourseAccessNames } from "~/src/hooks/use-course-access-names"

import { NEWSLETTER_SENDING } from "~/src/data/newsletter"
import { SECTION_CLASSES } from "~/src/presentation/theme/layout"

import { buildPageHead } from "~/src/lib/seo"

import { CourseCard, FeaturedCourseCard } from "~/src/presentation/components/custom/courses/course-card"
import { CataloguePending } from "~/src/presentation/components/custom/courses/courses-pending"
import { SignInInstead, UnlockLink } from "~/src/presentation/components/custom/courses/locked-lesson"
import { HighlightGroup } from "~/src/presentation/components/custom/highlight/highlight-group"
import { StructuredData } from "~/src/presentation/components/custom/structured-data"

import { ROUTES } from "~/src/routes"

const CompleteBand = ({ signedIn }: { readonly signedIn: boolean }): JSX.Element => {
  const t = useTranslations("pages.courses.course.unlock")

  const { offer } = useCourseAccessNames()

  return (
    <aside className="mt-6 flex flex-col gap-8 overflow-hidden rounded-lg border border-ring/30 bg-radial-[ellipse_at_0%_0%] from-ring/14 via-card via-60% to-card p-8 md:flex-row md:items-center md:justify-between md:p-12">
      <div className="max-w-2xl">
        <h2 className="text-headline-support text-balance text-foreground">{t("title", { offer })}</h2>
        <p className="mt-3 text-body text-pretty text-muted-foreground">{t("body", { offer })}</p>
      </div>
      <div className="flex shrink-0 flex-col items-start gap-4 md:items-stretch">
        <div className="flex flex-col gap-3 [&>a]:w-full">
          <UnlockLink access={LESSON_ACCESS.PAID} signedIn={signedIn} />
        </div>
        {!signedIn && <SignInInstead access={LESSON_ACCESS.PAID} className="md:text-center" />}
      </div>
    </aside>
  )
}

const CoursesPage = (): JSX.Element => {
  const t = useTranslations("pages.courses")
  const locale = getCurrentLocale()

  const { offer } = useCourseAccessNames()
  const { data } = useSuspenseQuery(catalogueQuery({ locale }))
  const { metadata } = Route.useLoaderData()

  const [featured, ...others] = data.courses
  const offersComplete = !data.viewer.unlocked && !data.viewer.mustConfirmEmail && data.courses.some((course) => course.paid > 0)

  return (
    <section className="relative isolate overflow-hidden">
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-[44rem] bg-radial-[ellipse_70%_60%_at_15%_0%] from-ring/12 to-transparent"
      />
      <div className={SECTION_CLASSES.CONTAINER}>
        <h1 className="max-w-[20ch] text-headline-peak text-balance text-foreground">{t("catalogue.title")}</h1>
        <p className="mt-6 max-w-2xl text-lead text-pretty text-muted-foreground">{t("catalogue.description", { offer })}</p>

        {featured === undefined && (
          <div className="mt-14 border-y border-border py-10 md:mt-20">
            <h2 className="text-title text-balance text-foreground">{t("catalogue.empty.title")}</h2>
            <p className="mt-2 max-w-2xl text-body text-pretty text-muted-foreground">
              {t("catalogue.empty.body", { sending: NEWSLETTER_SENDING })}
            </p>
          </div>
        )}

        {featured !== undefined && (
          <>
            <StructuredData
              data={catalogueStructuredData({
                ...metadata,
                breadcrumb: t("course.breadcrumb"),
                courses: data.courses,
                locale,
              })}
            />
            <MotionProvider>
              <HighlightGroup className="mt-14 grid gap-6 md:mt-20 md:grid-cols-2" element="ul" name="courses-highlight">
                <FeaturedCourseCard course={featured} />
                {others.map((course) => (
                  <CourseCard course={course} key={course.id} />
                ))}
              </HighlightGroup>
            </MotionProvider>
          </>
        )}

        {offersComplete && <CompleteBand signedIn={data.viewer.signedIn} />}
      </div>
    </section>
  )
}

const NAMESPACE = "pages.courses"

export const Route = createFileRoute("/_site/_marketing/courses/")({
  component: CoursesPage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const [metadata, catalogue] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      context.queryClient.query(catalogueQuery({ locale })),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
    ])

    return { locale, metadata, ...(catalogue.courses.length > 0 ? {} : { robots: ROBOTS.NOINDEX }) }
  },

  head: ({ loaderData }) =>
    buildPageHead({ ...loaderData?.metadata, locale: loaderData?.locale, pathname: ROUTES.COURSES, robots: loaderData?.robots }),

  pendingComponent: CataloguePending,
  staticData: { namespaces: [NAMESPACE] },
})
