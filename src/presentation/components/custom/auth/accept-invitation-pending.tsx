import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { AccountFormPending } from "~/src/presentation/components/custom/auth/account-form-pending"
import { AuthFooterPending } from "~/src/presentation/components/custom/auth/auth-footer-pending"
import { AuthTitlePending } from "~/src/presentation/components/custom/auth/auth-title-pending"
import { OAuthButtonsPending } from "~/src/presentation/components/custom/auth/oauth-buttons-pending"

export const AcceptInvitationPending = (): JSX.Element => (
  <div aria-busy="true" className="flex flex-col">
    <AuthTitlePending />
    <div className="mt-3 flex flex-col text-body">
      <Skeleton className="h-lh w-full scale-y-70" />
      <Skeleton className="h-lh w-1/2 scale-y-70" />
    </div>
    <div className="mt-10 flex flex-col gap-6">
      <OAuthButtonsPending />
      <AccountFormPending />
    </div>
    <AuthFooterPending />
  </div>
)
