import type { JSX } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { PlusCircle } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { COURSE_QUERY_KEYS } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { getCoursesPageQuery } from "~/src/modules/course/use-cases/get-courses"
import { moveCourseMutation } from "~/src/modules/course/use-cases/move-course"

import { dataGridPageSize } from "~/src/hooks/use-data-grid-preferences"
import { useErrorMessage } from "~/src/hooks/use-error-message"

import { ADMIN_PAGE_CLASS } from "~/src/presentation/theme/layout"

import { pageHead } from "~/src/lib/seo"

import { LinkButton } from "~/src/presentation/components/shadcn/button"

import { AdminCoursesPending } from "~/src/presentation/components/custom/admin/courses/admin-courses-pending"
import { CourseActions } from "~/src/presentation/components/custom/admin/courses/course-actions"
import { COURSE_GRID_ID, useCourseColumns } from "~/src/presentation/components/custom/admin/courses/course-columns"
import { DeleteCoursesButton } from "~/src/presentation/components/custom/admin/courses/delete-courses-button"
import { ExportCoursesButton } from "~/src/presentation/components/custom/admin/courses/export-courses-button"
import { ImportCoursesDialog } from "~/src/presentation/components/custom/admin/courses/import-courses-dialog"
import { DataGrid } from "~/src/presentation/components/custom/data-grid"
import { PageHeader } from "~/src/presentation/components/custom/page-header"

import { ROUTES } from "~/src/routes"

const COURSE_ORDER_SCOPE = { id: COURSE_GRID_ID }

const bulkActions = (courses: readonly Course["listRow"][]): JSX.Element => <DeleteCoursesButton courses={courses} />

const CoursesPage = (): JSX.Element => {
  const t = useTranslations("pages.admin.courses")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const columns = useCourseColumns()

  const move = useMutation({
    ...moveCourseMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSettled: () => queryClient.invalidateQueries({ queryKey: COURSE_QUERY_KEYS.ALL }),
    scope: COURSE_ORDER_SCOPE,
  })

  return (
    <div className={ADMIN_PAGE_CLASS}>
      <PageHeader
        actions={
          <>
            <ImportCoursesDialog />
            <ExportCoursesButton />
            <LinkButton className="h-9 gap-2" to={ROUTES.ADMIN.COURSES.CREATE} size="sm">
              <PlusCircle aria-hidden className="size-4" />
              {t("actions.create")}
            </LinkButton>
          </>
        }
        description={t("description")}
        title={t("title")}
      />

      <DataGrid
        bulkActions={bulkActions}
        columns={columns}
        empty={t("table.empty")}
        emptyDescription={t("table.emptyDescription")}
        id={COURSE_GRID_ID}
        label={t("title")}
        onReorder={({ offset, row }) => move.mutateAsync({ courseId: row.id, offset })}
        query={(request) => getCoursesPageQuery(courseZodSchemas.getCourses.parse(request))}
        rowActions={CourseActions}
        search={t("table.search")}
        selectable
      />
    </div>
  )
}

const NAMESPACE = "pages.admin.courses"

export const Route = createFileRoute("/admin/courses/")({
  component: CoursesPage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const pageSize = dataGridPageSize(COURSE_GRID_ID)
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
      context.queryClient.query({ ...getCoursesPageQuery({ pageSize }), staleTime: "static" }),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.ADMIN.COURSES.INDEX),
  pendingComponent: AdminCoursesPending,
  staticData: { namespaces: [NAMESPACE] },
})
