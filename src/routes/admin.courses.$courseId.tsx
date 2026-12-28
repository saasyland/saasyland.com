import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { ExternalLink } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { localize } from "~/src/modules/_core/utils/localized-text"
import { COURSE } from "~/src/modules/course/course.constants"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"

import { pageHead } from "~/src/lib/seo/page-head"

import { LinkButton } from "~/src/presentation/components/shadcn/button/link-button"

import { AdminCourseEditorPending } from "~/src/presentation/components/custom/admin/courses/admin-course-editor-pending"
import { CourseCoverCard } from "~/src/presentation/components/custom/admin/courses/course-cover-card"
import { CourseForm } from "~/src/presentation/components/custom/admin/courses/course-form"
import { CurriculumEditor } from "~/src/presentation/components/custom/admin/courses/curriculum-editor"
import { ExportCoursesButton } from "~/src/presentation/components/custom/admin/courses/export-courses-button"
import { PageHeader } from "~/src/presentation/components/custom/page/page-header"

import { ADMIN_PAGE_CLASS } from "~/src/presentation/styles/classes/page"

import { ROUTES } from "~/src/routes"

const CourseEditorPage = (): JSX.Element => {
  const t = useTranslations("pages.admin.courses.editor")

  const { courseId } = Route.useParams()

  const { course } = useSuspenseQuery(courseEditorQuery({ courseId })).data

  return (
    <div className={ADMIN_PAGE_CLASS}>
      <PageHeader
        actions={
          <>
            <ExportCoursesButton course={course} />
            {course.status === COURSE.STATUS.PUBLISHED && (
              <LinkButton
                className="h-9 gap-2"
                params={{ course: course.slug }}
                size="sm"
                target="_blank"
                to={ROUTES.COURSES.COURSE}
                variant="outline"
              >
                <ExternalLink aria-hidden className="size-4" />
                {t("view")}
              </LinkButton>
            )}
          </>
        }
        description={t("description")}
        title={localize({ text: course.title, locale: getCurrentLocale() })}
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,28rem)_1fr]">
        <div className="flex flex-col gap-6">
          <CourseForm course={course} />
          <CourseCoverCard />
        </div>
        <CurriculumEditor />
      </div>
    </div>
  )
}

export const Route = createFileRoute("/admin/courses/$courseId")({
  component: CourseEditorPage,

  loader: async ({ context, params }) => {
    const locale = getCurrentLocale()
    const data = await context.queryClient.query(courseEditorQuery({ courseId: params.courseId }))

    return {
      metadata: {
        title: localize({ text: data.course.title, locale }),
      },
    }
  },

  head: pageHead,
  pendingComponent: AdminCourseEditorPending,
})
