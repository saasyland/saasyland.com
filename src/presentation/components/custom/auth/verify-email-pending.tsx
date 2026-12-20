import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { AuthFieldPending } from "~/src/presentation/components/custom/auth/auth-field-pending"
import { AuthTitlePending } from "~/src/presentation/components/custom/auth/auth-title-pending"

export const VerifyEmailPending = (): JSX.Element => (
  <div aria-busy="true" className="flex flex-col">
    <AuthTitlePending />
    <Skeleton className="mt-3 h-lh w-4/5 scale-y-70 text-body" />
    <div className="mt-10 flex flex-col gap-6">
      <div className="flex flex-col text-body">
        <Skeleton className="h-lh w-full scale-y-70" />
        <Skeleton className="h-lh w-1/2 scale-y-70" />
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-11 w-full rounded-md" />
        <AuthFieldPending />
        <div className="flex h-11 items-center self-center text-body-sm">
          <Skeleton className="h-lh w-40 scale-y-70" />
        </div>
      </div>
    </div>
  </div>
)
