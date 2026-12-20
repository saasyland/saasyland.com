import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { AuthFieldPending } from "~/src/presentation/components/custom/auth/auth-field-pending"
import { AuthFooterPending } from "~/src/presentation/components/custom/auth/auth-footer-pending"
import { AuthTitlePending } from "~/src/presentation/components/custom/auth/auth-title-pending"

export const ForgotPasswordPending = (): JSX.Element => (
  <div aria-busy="true" className="flex flex-col">
    <AuthTitlePending />
    <div className="mt-3 flex flex-col text-body">
      <Skeleton className="h-lh w-full scale-y-70" />
      <Skeleton className="h-lh w-1/4 scale-y-70" />
    </div>
    <div className="mt-10 flex flex-col gap-6">
      <AuthFieldPending />
      <Skeleton className="h-11 w-full rounded-md" />
    </div>
    <AuthFooterPending />
  </div>
)
