import type { JSX } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { PlusCircle } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { addressRequest } from "~/src/integrations/tanstack-table/table.view"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { COURSE } from "~/src/modules/course/course.constants"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { getCoursesPageQuery } from "~/src/modules/course/use-cases/get-courses"
import { moveCourseMutation } from "~/src/modules/course/use-cases/move-course"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { pageHead } from "~/src/lib/seo/page-head"

import { LinkButton } from "~/src/presentation/components/shadcn/button/link-button"

import { AdminCoursesPending } from "~/src/presentation/components/custom/admin/courses/admin-courses-pending"
import { COURSE_GRID_ID, useCourseColumns } from "~/src/presentation/components/custom/admin/courses/course-columns"
import { DeleteCoursesButton } from "~/src/presentation/components/custom/admin/courses/delete-courses-button"
import { ExportCoursesButton } from "~/src/presentation/components/custom/admin/courses/export-courses-button"
import { ImportCoursesDialog } from "~/src/presentation/components/custom/admin/courses/import-courses-dialog"
import { DataGrid } from "~/src/presentation/components/custom/data-grid/data-grid"
import { PageHeader } from "~/src/presentation/components/custom/page/page-header"

import { ADMIN_PAGE_CLASS } from "~/src/presentation/styles/classes/page"

import { ROUTES } from "~/src/routes"

const COURSE_ORDER_SCOPE = { id: COURSE_GRID_ID }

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

    onSettled: () => queryClient.invalidateQueries({ queryKey: COURSE.QUERY_KEYS.ALL }),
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
        bulkActions={<DeleteCoursesButton />}
        columns={columns}
        empty={t("table.empty")}
        emptyDescription={t("table.emptyDescription")}
        id={COURSE_GRID_ID}
        label={t("title")}
        onReorder={async ({ offset, row }) => {
          await move.mutateAsync({ courseId: row.id, offset })
        }}
        query={(request) => getCoursesPageQuery(courseZodSchemas.getCourses.parse(request))}
        search={t("table.search")}
        selectable
      />
    </div>
  )
}

export const Route = createFileRoute("/admin/courses/")({
  component: CoursesPage,

  loader: async ({ context: { queryClient, tables } }) => {
    const request = courseZodSchemas.getCourses.safeParse(addressRequest({ id: COURSE_GRID_ID, tables }))

    if (request.success) {
      await queryClient.query({ ...getCoursesPageQuery(request.data), staleTime: "static" })
    }
  },

  head: pageHead,
  pendingComponent: AdminCoursesPending,
  staticData: { namespace: NAMESPACES.PAGES.ADMIN.COURSES.INDEX },
})
