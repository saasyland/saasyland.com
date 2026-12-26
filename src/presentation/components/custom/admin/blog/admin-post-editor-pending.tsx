import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { FieldPending } from "~/src/presentation/components/custom/admin/pending-blocks"
import { PageHeaderPending } from "~/src/presentation/components/custom/page/page-header-pending"

export const AdminPostEditorPending = (): JSX.Element => (
  <div aria-busy="true" className="flex w-full flex-col space-y-8">
    <PageHeaderPending actions={2} hasBack />
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex flex-col gap-6 rounded-lg border border-border p-6">
        <FieldPending />
        <FieldPending />
        <Skeleton className="h-96 w-full rounded-md" />
      </div>
      <div className="flex flex-col gap-6 rounded-lg border border-border p-6">
        <FieldPending />
        <FieldPending />
      </div>
    </div>
  </div>
)
