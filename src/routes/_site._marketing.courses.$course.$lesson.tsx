import { type JSX, Suspense, useState } from "react"

import { noop } from "@tanstack/react-query"
import { createFileRoute, isNotFound, notFound } from "@tanstack/react-router"
import { PanelLeftClose, PanelLeftOpen } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { ROBOTS } from "~/src/modules/_core/constants/seo"
import { slugField } from "~/src/modules/_core/utils/zod-fields"
import {
  courseLessons,
  courseShareImage,
  isAvailable,
  isOpenToVisitors,
  isPlayable,
  lessonNumber,
  lessonPageTitle,
  lessonPath,
  lessonStructuredData,
} from "~/src/modules/course/course.utils"
import { LESSON_SECTION_IDS } from "~/src/modules/lesson/lesson.constants"
import { loadLesson } from "~/src/modules/lesson/use-cases/get-lesson"
import { lessonPlaybackQuery } from "~/src/modules/lesson/use-cases/get-lesson-playback"

import { useLessonPage } from "~/src/hooks/use-lesson-page"

import { cn } from "~/src/lib/cn"
import { notFoundHead, rethrowAsNotFound } from "~/src/lib/not-found"
import { buildPageHead } from "~/src/lib/seo"

import { Button } from "~/src/presentation/components/shadcn/button"

import { CourseContents, CourseContentsSheet } from "~/src/presentation/components/custom/courses/course-contents"
import { LessonPending } from "~/src/presentation/components/custom/courses/courses-pending"
import { KeyMoments } from "~/src/presentation/components/custom/courses/key-moments"
import { LessonCompletionControl } from "~/src/presentation/components/custom/courses/lesson-completion-control"
import { LessonMedia } from "~/src/presentation/components/custom/courses/lesson-media"
import { LessonMeta } from "~/src/presentation/components/custom/courses/lesson-meta"
import { LessonNeighbourLink } from "~/src/presentation/components/custom/courses/lesson-neighbour-link"
import { LessonOnThisPage } from "~/src/presentation/components/custom/courses/lesson-on-this-page"
import { LessonStage } from "~/src/presentation/components/custom/courses/lesson-stage"
import { LessonTranscript, TranscriptPending } from "~/src/presentation/components/custom/courses/lesson-transcript"
import { LessonUpNext } from "~/src/presentation/components/custom/courses/lesson-up-next"
import { MaterialsList } from "~/src/presentation/components/custom/courses/materials-list"
import { RichText } from "~/src/presentation/components/custom/rich-text"
import { StructuredData } from "~/src/presentation/components/custom/structured-data"

import { ROUTES } from "~/src/routes"

const SIDEBAR_ID = "lesson-sidebar"

const LessonPage = (): JSX.Element => {
  const t = useTranslations("pages.courses")
  const locale = getCurrentLocale()
  const data = useLessonPage()

  const [isSidebarOpen, setIsSidebarOpen] = useState(true)

  const { lesson } = data
  const playable = isPlayable(lesson)
  const number = lessonNumber({ lessons: courseLessons(data), slug: lesson.slug })

  return (
    <section className="relative">
      <StructuredData data={lessonStructuredData({ catalogue: t("course.breadcrumb"), course: data.course, lesson, locale })} />
      <div
        className={cn("mx-auto grid w-full max-w-site gap-8 px-4 pt-6 pb-20 md:px-6 md:pt-8 xl:gap-10", {
          "lg:grid-cols-[18rem_minmax(0,1fr)]": isSidebarOpen,
        })}
      >
        <aside
          className={cn(
            "self-start max-lg:hidden lg:sticky lg:top-[calc(var(--spacing-header)+var(--spacing)*6)] lg:max-h-[calc(100dvh-var(--spacing-header)-var(--spacing)*12)] lg:overflow-y-auto lg:overscroll-contain",
            { "lg:hidden": !isSidebarOpen },
          )}
          id={SIDEBAR_ID}
        >
          <CourseContents currentSlug={lesson.slug} data={data} />
        </aside>

        <LessonMedia courseSlug={data.course.slug} lesson={lesson}>
          <div className="min-w-0">
            <LessonStage course={data.course} lesson={lesson} number={number} viewer={data.viewer} />

            <div className="mt-3 flex flex-wrap items-center gap-2 border-b border-border pb-3">
              <Button
                aria-controls={SIDEBAR_ID}
                aria-expanded={isSidebarOpen}
                className="max-lg:hidden"
                onPress={() => {
                  setIsSidebarOpen((open) => !open)
                }}
                size="sm"
                variant="ghost"
              >
                {isSidebarOpen && <PanelLeftClose aria-hidden className="size-3.5" />}
                {!isSidebarOpen && <PanelLeftOpen aria-hidden className="size-3.5" />}
                {isSidebarOpen ? t("lesson.hideContents") : t("lesson.showContents")}
              </Button>
              <div className="lg:hidden">
                <CourseContentsSheet currentSlug={lesson.slug} data={data} key={lesson.slug} />
              </div>
              <div className="ml-auto flex min-w-0 items-center gap-2">
                {data.viewer.signedIn && isAvailable(lesson) && <LessonCompletionControl />}
                <LessonUpNext />
              </div>
            </div>

            <article className="mx-auto max-w-3xl pt-10">
              <h1 className="text-headline-peak text-balance text-foreground">{lesson.title}</h1>
              <LessonMeta className="mt-4" lesson={lesson} />
              <LessonOnThisPage />
              <p className="mt-6 text-lead text-pretty text-muted-foreground">{lesson.summary}</p>
              {lesson.description.length > 0 && (
                <div className="mt-6" id={LESSON_SECTION_IDS.DESCRIPTION}>
                  <RichText className="text-body text-pretty text-muted-foreground" text={lesson.description} />
                </div>
              )}

              <KeyMoments moments={lesson.keyMoments} playable={playable} />
              {playable && lesson.captionLocales.length > 0 && (
                <Suspense fallback={<TranscriptPending />}>
                  <LessonTranscript courseSlug={data.course.slug} lessonSlug={lesson.slug} />
                </Suspense>
              )}
              {lesson.attachments.length > 0 && <MaterialsList attachments={lesson.attachments} />}

              <nav aria-label={t("lesson.neighbours")} className="mt-14 flex flex-col gap-3 sm:flex-row">
                <LessonNeighbourLink direction="previous" />
                <LessonNeighbourLink direction="next" />
              </nav>
            </article>
          </div>
        </LessonMedia>
      </div>
    </section>
  )
}

const NAMESPACE = "pages.courses"

export const Route = createFileRoute("/_site/_marketing/courses/$course/$lesson")({
  component: LessonPage,

  loader: async ({ context, params, preload }) => {
    if (![params.course, params.lesson].every((slug) => slugField.safeParse(slug).success)) {
      throw notFound()
    }

    const locale = getCurrentLocale()
    const input = { courseSlug: params.course, lessonSlug: params.lesson, locale }
    const [data] = await Promise.all([
      loadLesson({ input, preload, queryClient: context.queryClient }).catch(rethrowAsNotFound),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
    ])

    const { lesson, playback } = data
    if (playback !== undefined) {
      void context.queryClient
        .query({ ...lessonPlaybackQuery({ courseSlug: params.course, lessonSlug: params.lesson }), initialData: playback })
        .catch(noop)
    }

    return {
      course: { cover: data.course.cover, title: data.course.title },
      locale,
      pathname: lessonPath({ course: data.course.slug, lesson: lesson.slug }),
      summary: lesson.summary,
      title: lessonPageTitle({ course: data.course.title, lesson: lesson.title }),
      ...(isOpenToVisitors(lesson) ? {} : { robots: ROBOTS.NOINDEX }),
    }
  },

  head: ({ loaderData, match }) => {
    if (isNotFound(match.error)) {
      return notFoundHead(getCurrentLocale())
    }

    return buildPageHead({
      description: loaderData?.summary,
      image: loaderData && courseShareImage(loaderData.course),
      locale: loaderData?.locale,
      pathname: loaderData?.pathname ?? ROUTES.COURSES,
      robots: loaderData?.robots,
      title: loaderData?.title,
    })
  },

  pendingComponent: LessonPending,
  staticData: { namespaces: [NAMESPACE] },
})
