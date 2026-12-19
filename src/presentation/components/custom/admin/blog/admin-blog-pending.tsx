import type { JSX } from "react"

import { BLOG_POST_COLUMN_SIZES } from "~/src/presentation/theme/blog-columns"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { DATA_GRID_ACTIONS_SIZE, DataGridPending } from "~/src/presentation/components/custom/data-grid-pending"
import { PageHeaderPending } from "~/src/presentation/components/custom/page-header"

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
  { cell: <Skeleton className="h-lh w-24 scale-y-70 text-sm" />, id: "published", width: BLOG_POST_COLUMN_SIZES.published },
  { cell: <Skeleton className="h-lh w-24 scale-y-70 text-sm" />, id: "updated", width: BLOG_POST_COLUMN_SIZES.updated },
] as const

export const AdminBlogPending = (): JSX.Element => (
  <div aria-busy="true" className="flex w-full flex-col space-y-8">
    <PageHeaderPending actions={1} />
    <DataGridPending actionsWidth={DATA_GRID_ACTIONS_SIZE} columns={BLOG_POST_PENDING_COLUMNS} />
  </div>
)
