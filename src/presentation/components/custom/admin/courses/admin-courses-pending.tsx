import type { JSX } from "react"

import { COURSE_COLUMN_SIZES } from "~/src/presentation/theme/courses-columns"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { DATA_GRID_ACTIONS_SIZE, DataGridPending } from "~/src/presentation/components/custom/data-grid-pending"
import { PageHeaderPending } from "~/src/presentation/components/custom/page-header"

const COURSE_LIST_ACTIONS = 3

const COURSE_PENDING_COLUMNS = [
  { cell: <Skeleton className="ml-auto h-lh w-4 scale-y-70 text-sm" />, id: "position", width: COURSE_COLUMN_SIZES.position },
  {
    cell: (
      <div className="flex flex-col">
        <Skeleton className="h-lh w-40 scale-y-70 text-sm" />
        <Skeleton className="h-lh w-28 scale-y-70 text-spec" />
      </div>
    ),
    id: "course",
    width: COURSE_COLUMN_SIZES.course,
  },
  { cell: <Skeleton className="h-lh w-16 scale-y-70 text-sm" />, id: "kind", width: COURSE_COLUMN_SIZES.kind },
  { cell: <Skeleton className="h-5.5 w-18 rounded-md" />, id: "status", width: COURSE_COLUMN_SIZES.status },
  { cell: <Skeleton className="h-lh w-6 scale-y-70 text-sm" />, id: "lessons", width: COURSE_COLUMN_SIZES.lessons },
  { cell: <Skeleton className="h-lh w-20 scale-y-70 text-sm" />, id: "updatedAt", width: COURSE_COLUMN_SIZES.updatedAt },
] as const

export const AdminCoursesPending = (): JSX.Element => (
  <div aria-busy="true" className="flex w-full flex-col space-y-8">
    <PageHeaderPending actions={COURSE_LIST_ACTIONS} />
    <DataGridPending actionsWidth={DATA_GRID_ACTIONS_SIZE} columns={COURSE_PENDING_COLUMNS} isReorderable isSelectable />
  </div>
)
