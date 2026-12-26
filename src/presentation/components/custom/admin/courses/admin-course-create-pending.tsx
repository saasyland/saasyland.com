import type { JSX } from "react"

import { CourseFormPending } from "~/src/presentation/components/custom/admin/courses/course-form-pending"
import { PageHeaderPending } from "~/src/presentation/components/custom/page/page-header-pending"

export const AdminCourseCreatePending = (): JSX.Element => (
  <div aria-busy="true" className="flex w-full max-w-3xl flex-col space-y-8">
    <PageHeaderPending />
    <CourseFormPending fields={3} />
  </div>
)
