import type { JSX } from "react"

import { Card, CardContent, CardFooter, CardHeader } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { FieldPending } from "~/src/presentation/components/custom/admin/pending-blocks"
import { PageHeaderPending } from "~/src/presentation/components/custom/page/page-header-pending"

const PREVIEW_LINES: readonly string[] = ["first", "second", "third"]

export const AdminNewsletterComposePending = (): JSX.Element => (
  <div aria-busy="true" className="flex w-full flex-col space-y-8">
    <PageHeaderPending hasBack />
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <Skeleton className="h-lh w-32 scale-y-70 text-base" />
          <Skeleton className="h-lh w-64 max-w-full scale-y-70 text-sm" />
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <Skeleton className="h-12 w-full rounded-lg" />
          <FieldPending />
          <div className="flex w-full flex-col gap-2">
            <Skeleton className="h-lh w-28 scale-y-70 text-sm leading-snug" />
            <Skeleton className="h-80 w-full rounded-md" />
          </div>
        </CardContent>
        <CardFooter className="justify-between">
          <Skeleton className="h-lh w-48 scale-y-70 text-body-sm" />
          <Skeleton className="h-9 w-28 rounded-md" />
        </CardFooter>
      </Card>
      <Card>
        <CardHeader className="border-b">
          <Skeleton className="h-lh w-24 scale-y-70 text-base" />
          <Skeleton className="h-lh w-56 max-w-full scale-y-70 text-sm" />
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Skeleton className="h-lh w-64 max-w-full scale-y-70 text-title" />
          {PREVIEW_LINES.map((line) => (
            <Skeleton className="h-lh w-full scale-y-70 text-body-sm" key={line} />
          ))}
        </CardContent>
      </Card>
    </div>
  </div>
)
