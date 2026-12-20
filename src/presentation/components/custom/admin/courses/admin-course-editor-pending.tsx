import type { JSX } from "react"

import { Card, CardContent, CardHeader } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { CourseFormPending } from "~/src/presentation/components/custom/admin/courses/course-form-pending"
import { FieldPending } from "~/src/presentation/components/custom/admin/pending-blocks"
import { PageHeaderPending } from "~/src/presentation/components/custom/page-header-pending"

const CURRICULUM_LESSONS = ["first", "second", "third"] as const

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
      <Card>
        <CardHeader>
          <Skeleton className="h-lh w-28 scale-y-70 text-base" />
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border">
            <Skeleton className="h-12 w-full rounded-none" />
            <div className="px-4">
              {CURRICULUM_LESSONS.map((lesson) => (
                <div
                  className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-2 gap-y-2 border-b border-border py-3 last:border-b-0"
                  key={lesson}
                >
                  <Skeleton className="h-lh w-4 scale-y-70 text-spec" />
                  <div className="flex flex-col">
                    <Skeleton className="h-lh w-3/5 scale-y-70 text-sm" />
                    <Skeleton className="mt-0.5 h-lh w-2/5 scale-y-70 text-spec" />
                  </div>
                  <div className="col-start-2 flex items-center gap-1.5">
                    <Skeleton className="h-5.5 w-24 rounded-md" />
                    <Skeleton className="h-5.5 w-16 rounded-md" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  </div>
)
