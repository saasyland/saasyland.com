import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { AuthFieldPending } from "~/src/presentation/components/custom/auth/auth-field-pending"
import { AuthTitlePending } from "~/src/presentation/components/custom/auth/auth-title-pending"
import { PasswordRequirementsPending } from "~/src/presentation/components/custom/auth/password-requirements-pending"

export const ResetPasswordPending = (): JSX.Element => (
  <div aria-busy="true" className="flex flex-col">
    <AuthTitlePending />
    <Skeleton className="mt-3 h-lh w-4/5 scale-y-70 text-body" />
    <div className="mt-10 flex flex-col gap-6">
      <AuthFieldPending />
      <PasswordRequirementsPending />
      <Skeleton className="h-11 w-full rounded-md" />
    </div>
  </div>
)
