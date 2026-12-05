import type { JSX } from "react"

import { BLOG_POST_COLUMN_SIZES } from "~/src/data/admin-blog"
import { DATA_GRID_ACTIONS_SIZE } from "~/src/data/data-grid"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { AdminPageHeaderPending } from "~/src/presentation/components/custom/admin/admin-page-header"
import { DataGridPending } from "~/src/presentation/components/custom/data-grid-pending"

const DatePending = (): JSX.Element => <Skeleton className="h-lh w-24 scale-y-70 text-sm" />

const BLOG_POST_PENDING_COLUMNS = [
  {
    cell: (
      <div className="flex flex-col">
        <Skeleton className="h-lh w-64 scale-y-70 text-sm" />
        <Skeleton className="h-lh w-48 scale-y-70 font-mono text-spec" />
      </div>
    ),
    id: "post",
    width: BLOG_POST_COLUMN_SIZES.post,
  },
  { cell: <Skeleton className="h-lh w-48 scale-y-70 font-mono text-spec" />, id: "languages", width: BLOG_POST_COLUMN_SIZES.languages },
  { cell: <DatePending />, id: "published", width: BLOG_POST_COLUMN_SIZES.published },
  { cell: <DatePending />, id: "updated", width: BLOG_POST_COLUMN_SIZES.updated },
] as const

export const AdminBlogPending = (): JSX.Element => (
  <div aria-busy="true" className="flex w-full flex-col space-y-8">
    <AdminPageHeaderPending actions={1} />
    <DataGridPending actionsWidth={DATA_GRID_ACTIONS_SIZE} columns={BLOG_POST_PENDING_COLUMNS} />
  </div>
)

const FieldPending = (): JSX.Element => (
  <div className="flex flex-col gap-2">
    <Skeleton className="h-lh w-24 scale-y-70 text-sm" />
    <Skeleton className="h-9 w-full rounded-md" />
  </div>
)

export const AdminPostEditorPending = (): JSX.Element => (
  <div aria-busy="true" className="flex w-full flex-col space-y-8">
    <AdminPageHeaderPending actions={2} hasBack />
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
