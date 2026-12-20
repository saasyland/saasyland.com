import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const CourseCardBodyPending = (): JSX.Element => (
  <>
    <Skeleton className="h-lh w-2/3 scale-y-75 text-headline-support" />
    <div className="mt-3 flex flex-col text-body">
      <Skeleton className="h-lh w-full scale-y-70" />
      <Skeleton className="h-lh w-3/5 scale-y-70" />
    </div>
    <Skeleton className="mt-6 h-lh w-56 scale-y-70 text-spec" />
  </>
)
