import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

const STATEMENT_FIELDS = ["name", "email", "reference"] as const

export const WithdrawalFormPending = (): JSX.Element => (
  <div className="flex flex-col gap-6">
    <Skeleton className="h-20 w-full rounded-lg" />
    <div className="flex flex-col gap-7">
      {STATEMENT_FIELDS.map((field) => (
        <div className="flex flex-col gap-3" key={field}>
          <Skeleton className="h-lh w-32 scale-y-70 text-sm" />
          <Skeleton className="h-9 w-full rounded-md" />
        </div>
      ))}
    </div>
    <Skeleton className="h-9 w-40 rounded-md" />
  </div>
)
