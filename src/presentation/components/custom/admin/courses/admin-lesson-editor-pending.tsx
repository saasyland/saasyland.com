import type { JSX } from "react"

import { Card, CardContent, CardHeader } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { CourseFormPending } from "~/src/presentation/components/custom/admin/courses/course-form-pending"
import { PageHeaderPending } from "~/src/presentation/components/custom/page/page-header-pending"

const LESSON_SIDE_CARDS = ["video", "materials"] as const

export const AdminLessonEditorPending = (): JSX.Element => (
  <div aria-busy="true" className="flex w-full flex-col space-y-8">
    <PageHeaderPending actions={1} hasBack />
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
      <CourseFormPending fields={4} />
      <div className="flex flex-col gap-6">
        {LESSON_SIDE_CARDS.map((card) => (
          <Card key={card}>
            <CardHeader>
              <Skeleton className="h-lh w-28 scale-y-70 text-base" />
              <Skeleton className="h-lh w-64 max-w-full scale-y-70 text-sm" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-16 w-full rounded-md" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  </div>
)
