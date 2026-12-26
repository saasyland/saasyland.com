import type { JSX } from "react"

import { Card, CardContent, CardHeader } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { CourseFormPending } from "~/src/presentation/components/custom/admin/courses/course-form-pending"
import { CurriculumPending } from "~/src/presentation/components/custom/admin/courses/curriculum-pending"
import { FieldPending } from "~/src/presentation/components/custom/admin/pending-blocks"
import { PageHeaderPending } from "~/src/presentation/components/custom/page/page-header-pending"

export const AdminCourseEditorPending = (): JSX.Element => (
  <div aria-busy="true" className="flex w-full flex-col space-y-8">
    <PageHeaderPending actions={1} />
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,28rem)_1fr]">
      <div className="flex flex-col gap-6">
        <CourseFormPending fields={3} />
        <Card>
          <CardHeader>
            <Skeleton className="h-lh w-24 scale-y-70 text-base" />
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Skeleton className="aspect-video w-full rounded-md" />
            <FieldPending />
          </CardContent>
        </Card>
      </div>
      <CurriculumPending />
    </div>
  </div>
)
