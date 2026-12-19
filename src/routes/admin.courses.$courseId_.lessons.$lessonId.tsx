import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute, linkOptions, notFound } from "@tanstack/react-router"
import { ExternalLink } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { localize } from "~/src/modules/_core/utils/localized-text"
import { COURSE_STATUS } from "~/src/modules/course/course.constants"
import { findEditorLesson } from "~/src/modules/course/course.utils"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"
import { LESSON_STATUS } from "~/src/modules/lesson/lesson.constants"

import { ADMIN_PAGE_CLASS } from "~/src/presentation/theme/layout"

import { recordHead, rethrowAsNotFound } from "~/src/lib/not-found"

import { LinkButton } from "~/src/presentation/components/shadcn/button"

import { AdminLessonEditorPending } from "~/src/presentation/components/custom/admin/courses-pending"
import { LessonForm } from "~/src/presentation/components/custom/admin/courses/lesson-form"
import { LessonMaterials } from "~/src/presentation/components/custom/admin/courses/lesson-materials"
import { LessonVideo } from "~/src/presentation/components/custom/admin/courses/lesson-video"
import { DefaultNotFound } from "~/src/presentation/components/custom/default-not-found"
import { PageHeader } from "~/src/presentation/components/custom/page-header"

import { ROUTES } from "~/src/routes"

const LessonEditorPage = (): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lessonEditor")
  const locale = getCurrentLocale()

  const { courseId, lessonId } = Route.useParams()

  const { data } = useSuspenseQuery(courseEditorQuery({ courseId }))

  const lesson = findEditorLesson({ editor: data, lessonId })

  if (lesson === undefined) {
    return <DefaultNotFound />
  }

  const isPublic = data.course.status === COURSE_STATUS.PUBLISHED && lesson.status === LESSON_STATUS.PUBLISHED

  return (
    <div className={ADMIN_PAGE_CLASS}>
      <PageHeader
        actions={
          isPublic && (
            <LinkButton
              className="h-9 gap-2"
              params={{ course: data.course.slug, lesson: lesson.slug }}
              size="sm"
              target="_blank"
              to="/courses/$course/$lesson"
              variant="outline"
            >
              <ExternalLink aria-hidden className="size-4" />
              {t("view")}
            </LinkButton>
          )
        }
        back={{
          label: localize({ text: data.course.title, locale }),
          link: linkOptions({ params: { courseId }, to: "/admin/courses/$courseId" }),
        }}
        description={t("pageDescription")}
        title={localize({ text: lesson.title, locale })}
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <LessonForm key={lesson.id} lesson={lesson} />
        <div className="flex flex-col gap-6">
          <LessonVideo lesson={lesson} />
          <LessonMaterials lesson={lesson} />
        </div>
      </div>
    </div>
  )
}

export const Route = createFileRoute("/admin/courses/$courseId_/lessons/$lessonId")({
  component: LessonEditorPage,

  loader: async ({ context, params }) => {
    const locale = getCurrentLocale()
    const data = await context.queryClient.query(courseEditorQuery({ courseId: params.courseId })).catch(rethrowAsNotFound)

    const lesson = findEditorLesson({ editor: data, lessonId: params.lessonId })
    if (lesson === undefined) {
      throw notFound()
    }

    return {
      locale,
      pathname: `${ROUTES.ADMIN.COURSES.INDEX}/${data.course.id}/lessons/${lesson.id}`,
      title: `${localize({ text: lesson.title, locale })} · ${localize({ text: data.course.title, locale })}`,
    }
  },

  head: recordHead(ROUTES.ADMIN.COURSES.INDEX),
  pendingComponent: AdminLessonEditorPending,
})
