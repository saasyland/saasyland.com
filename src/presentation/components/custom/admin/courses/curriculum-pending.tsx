import type { JSX } from "react"

import { Card, CardContent, CardHeader } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

const CURRICULUM_LESSONS = ["first", "second", "third"] as const

export const CurriculumPending = (): JSX.Element => (
  <Card>
    <CardHeader>
      <Skeleton className="h-lh w-28 scale-y-70 text-base" />
    </CardHeader>
    <CardContent>
      <div className="rounded-lg border border-border">
        <Skeleton className="h-12 w-full rounded-none" />
        <div className="px-4">
          {CURRICULUM_LESSONS.map((lesson) => (
            <div className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-2 gap-y-2 border-b border-border py-3 last:border-b-0" key={lesson}>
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
)
