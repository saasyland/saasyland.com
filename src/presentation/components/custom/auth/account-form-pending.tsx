import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { AuthFieldPending } from "~/src/presentation/components/custom/auth/auth-field-pending"
import { PasswordRequirementsPending } from "~/src/presentation/components/custom/auth/password-requirements-pending"

export const AccountFormPending = (): JSX.Element => (
  <div className="flex flex-col gap-6">
    <div className="flex flex-col gap-5">
      <AuthFieldPending />
      <AuthFieldPending />
      <AuthFieldPending />
    </div>
    <PasswordRequirementsPending />
    <Skeleton className="h-11 w-full rounded-md" />
  </div>
)
