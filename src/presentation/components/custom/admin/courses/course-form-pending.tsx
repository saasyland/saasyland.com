import type { JSX } from "react"

import { Card, CardContent, CardHeader } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { FieldPending } from "~/src/presentation/components/custom/admin/pending-blocks"

export const CourseFormPending = ({ fields }: { readonly fields: number }): JSX.Element => (
  <Card>
    <CardHeader>
      <Skeleton className="h-lh w-32 scale-y-70 text-base" />
    </CardHeader>
    <CardContent className="flex flex-col gap-6">
      {Array.from({ length: fields }, (_, index) => (
        <FieldPending key={index} />
      ))}
      <div className="grid gap-4 sm:grid-cols-2">
        <FieldPending />
        <FieldPending />
      </div>
    </CardContent>
  </Card>
)
