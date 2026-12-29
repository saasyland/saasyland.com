import { type JSX, Suspense, useState } from "react"

import { createFileRoute, notFound } from "@tanstack/react-router"
import { PanelLeftClose, PanelLeftOpen } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { courseShareImage, lessonPageTitle, lessonStructuredData } from "~/src/modules/course/course.seo"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { isAvailable, isFreePreview, isPlayable } from "~/src/modules/lesson/lesson.utils"
import { loadLesson } from "~/src/modules/lesson/use-cases/get-lesson"
import { lessonPlaybackQuery } from "~/src/modules/lesson/use-cases/get-lesson-playback"

import { useLessonPage } from "~/src/hooks/courses/use-lesson-page"

import { attemptAsync } from "~/src/lib/errors/result"
import { pageHead } from "~/src/lib/seo/page-head"

import { Button } from "~/src/presentation/components/shadcn/button"

import { CourseContents } from "~/src/presentation/components/custom/courses/course-contents"
import { CourseContentsSheet } from "~/src/presentation/components/custom/courses/course-contents-sheet"
import { KeyMoments } from "~/src/presentation/components/custom/courses/key-moments"
import { LessonCompletionControl } from "~/src/presentation/components/custom/courses/lesson-completion-control"
import { LessonMedia } from "~/src/presentation/components/custom/courses/lesson-media"
import { LessonMeta } from "~/src/presentation/components/custom/courses/lesson-meta"
import { LessonNeighbourLink } from "~/src/presentation/components/custom/courses/lesson-neighbour-link"
import { LessonOnThisPage } from "~/src/presentation/components/custom/courses/lesson-on-this-page"
import { LessonPending } from "~/src/presentation/components/custom/courses/lesson-pending"
import { LessonStage } from "~/src/presentation/components/custom/courses/lesson-stage"
import { LessonTranscript } from "~/src/presentation/components/custom/courses/lesson-transcript"
import { LessonTranscriptPending } from "~/src/presentation/components/custom/courses/lesson-transcript-pending"
import { LessonUpNext } from "~/src/presentation/components/custom/courses/lesson-up-next"
import { MaterialsList } from "~/src/presentation/components/custom/courses/materials-list"
import { RichText } from "~/src/presentation/components/custom/courses/rich-text"
import { StructuredData } from "~/src/presentation/components/custom/document/structured-data"

const SIDEBAR_ID = "lesson-sidebar"

const LessonPage = (): JSX.Element => {
  const t = useTranslations("pages.courses")
  const locale = getCurrentLocale()
  const data = useLessonPage()

  const [isSidebarOpen, setIsSidebarOpen] = useState(true)

  const { lesson } = data
  const playable = isPlayable(lesson)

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
          <CourseContents />
        </aside>

        <LessonMedia>
          <div className="min-w-0">
            <LessonStage />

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
                {isSidebarOpen ? <PanelLeftClose aria-hidden className="size-3.5" /> : <PanelLeftOpen aria-hidden className="size-3.5" />}
                {isSidebarOpen ? t("lesson.hideContents") : t("lesson.showContents")}
              </Button>
              <div className="lg:hidden">
                <CourseContentsSheet key={lesson.slug} />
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
              {Boolean(lesson.description) && (
                <div className="mt-6" id={LESSON.SECTION_IDS.DESCRIPTION}>
                  <RichText className="text-body text-pretty text-muted-foreground" text={lesson.description} />
                </div>
              )}

              <KeyMoments />
              {playable && lesson.captionLocales.length > 0 && (
                <Suspense fallback={<LessonTranscriptPending />}>
                  <LessonTranscript />
                </Suspense>
              )}
              <MaterialsList />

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

export const Route = createFileRoute("/_site/_marketing/courses/$course/$lesson")({
  validateSearch: authZodSchemas.authSearch,
  component: LessonPage,

  loader: async ({ context, params, preload }) => {
    if ([params.course, params.lesson].every((slug) => fieldsZodSchemas.slug.safeParse(slug).success)) {
      const locale = getCurrentLocale()
      const input = { courseSlug: params.course, lessonSlug: params.lesson }
      const { course, lesson, playback } = await loadLesson({ input: { ...input, locale }, preload, queryClient: context.queryClient })

      if (playback) {
        void attemptAsync(() => context.queryClient.query({ ...lessonPlaybackQuery(input), initialData: playback }))
      }

      const image = courseShareImage(course)

      return {
        metadata: {
          description: lesson.summary,
          ...(image && { image }),
          isNoindex: !isFreePreview(lesson),
          title: lessonPageTitle({ course: course.title, lesson: lesson.title }),
        },
      }
    }

    throw notFound()
  },

  head: pageHead,
  pendingComponent: LessonPending,
})
