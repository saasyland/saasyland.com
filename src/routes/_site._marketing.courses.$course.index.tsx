import type { JSX } from "react"

import { Link, createFileRoute, isNotFound, notFound } from "@tanstack/react-router"
import { ArrowLeft } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { slugField } from "~/src/modules/_core/utils/zod-fields"
import { courseLessons, coursePath, courseShareImage, courseStructuredData, isFreePreview } from "~/src/modules/course/course.utils"
import { courseQuery } from "~/src/modules/course/use-cases/get-course"

import { useCoursePage } from "~/src/hooks/use-course-page"

import { notFoundHead, rethrowAsNotFound } from "~/src/lib/not-found"
import { buildPageHead } from "~/src/lib/seo"

import { CourseBadges } from "~/src/presentation/components/custom/courses/course-card"
import { CourseCover } from "~/src/presentation/components/custom/courses/course-cover"
import { CourseFacts } from "~/src/presentation/components/custom/courses/course-facts"
import { CoursePageList } from "~/src/presentation/components/custom/courses/course-page-list"
import { CoursePageProgress } from "~/src/presentation/components/custom/courses/course-page-progress"
import { CoursePanel } from "~/src/presentation/components/custom/courses/course-panel"
import { CoursePending } from "~/src/presentation/components/custom/courses/courses-pending"
import { Curriculum } from "~/src/presentation/components/custom/courses/curriculum"
import { StructuredData } from "~/src/presentation/components/custom/structured-data"

import { ROUTES } from "~/src/routes"

const CURRICULUM_TITLE_ID = "course-curriculum"

const CoursePage = (): JSX.Element => {
  const t = useTranslations("pages.courses")
  const locale = getCurrentLocale()
  const data = useCoursePage()

  const lessons = courseLessons(data)
  const facts = {
    durationMs: lessons.reduce((total, lesson) => total + (lesson.durationMs ?? 0), 0),
    lessons: lessons.length,
    previews: lessons.filter((lesson) => isFreePreview(lesson)).length,
    recorded: lessons.filter((lesson) => !lesson.recording).length,
  }

  return (
    <section className="relative isolate">
      <StructuredData
        data={courseStructuredData({
          catalogue: t("course.breadcrumb"),
          level: t(`levels.${data.course.level}`),
          locale,
          page: data,
        })}
      />
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[38rem] overflow-hidden mask-b-from-20% opacity-40">
        <CourseCover className="size-full scale-110 blur-3xl" course={data.course} isDecorative isPriority sizes="10vw" />
      </div>
      <div className="mx-auto grid w-full max-w-site px-6 pt-16 pb-section md:px-10 md:pt-24 md:pb-32 lg:grid-cols-[minmax(0,1fr)_0.75rem_23rem] lg:grid-rows-[auto_1fr] lg:gap-x-10 xl:gap-x-14">
        <header className="min-w-0 lg:col-start-1 lg:row-start-1">
          <Link
            className="inline-flex items-center gap-2 rounded-sm text-body-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            to={ROUTES.COURSES}
          >
            <ArrowLeft aria-hidden className="size-3.5" />
            {t("course.breadcrumb")}
          </Link>
          <CourseBadges className="mt-8" course={data.course} />
          <h1 className="mt-5 max-w-[20ch] text-display-gate text-balance text-foreground">{data.course.title}</h1>
          <p className="mt-6 max-w-2xl text-lead text-pretty text-muted-foreground">{data.course.summary}</p>
          <CourseFacts className="mt-6" course={facts} />
          {data.viewer.signedIn && <CoursePageProgress />}
        </header>

        <div
          aria-hidden
          className="hidden bg-[repeating-linear-gradient(135deg,var(--color-border)_0_1px,transparent_1px_7px)] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:block"
        />

        <CoursePanel
          className="mt-12 lg:sticky lg:top-[calc(var(--spacing-header)+var(--spacing)*6)] lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:max-h-[calc(100dvh-var(--spacing-header)-var(--spacing)*12)] lg:self-start lg:overflow-y-auto lg:overscroll-contain"
          data={data}
        />

        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <div className="mt-16 grid gap-10 md:grid-cols-2 md:gap-12">
            <CoursePageList list="outcomes" />
            <CoursePageList list="prerequisites" />
          </div>

          <section aria-labelledby={CURRICULUM_TITLE_ID} className="mt-16">
            <h2 className="text-headline-support text-foreground" id={CURRICULUM_TITLE_ID}>
              {t("course.curriculum")}
            </h2>
            <div className="mt-8">
              <Curriculum chapters={data.chapters} courseSlug={data.course.slug} signedIn={data.viewer.signedIn} />
            </div>
          </section>
        </div>
      </div>
    </section>
  )
}

const NAMESPACE = "pages.courses"

export const Route = createFileRoute("/_site/_marketing/courses/$course/")({
  component: CoursePage,

  loader: async ({ context, params }) => {
    if (!slugField.safeParse(params.course).success) {
      throw notFound()
    }

    const locale = getCurrentLocale()
    const [data] = await Promise.all([
      context.queryClient.query(courseQuery({ locale, slug: params.course })).catch(rethrowAsNotFound),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
    ])

    return {
      cover: data.course.cover,
      locale,
      pathname: coursePath(data.course.slug),
      summary: data.course.summary,
      title: data.course.title,
    }
  },

  head: ({ loaderData, match }) => {
    if (isNotFound(match.error)) {
      return notFoundHead(getCurrentLocale())
    }

    return buildPageHead({
      description: loaderData?.summary,
      image: loaderData && courseShareImage(loaderData),
      locale: loaderData?.locale,
      pathname: loaderData?.pathname ?? ROUTES.COURSES,
      title: loaderData?.title,
    })
  },

  pendingComponent: CoursePending,
  staticData: { namespaces: [NAMESPACE] },
})
