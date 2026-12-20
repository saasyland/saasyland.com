import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { AuthFieldPending } from "~/src/presentation/components/custom/auth/auth-field-pending"
import { AuthFooterPending } from "~/src/presentation/components/custom/auth/auth-footer-pending"
import { AuthTitlePending } from "~/src/presentation/components/custom/auth/auth-title-pending"
import { OAuthButtonsPending } from "~/src/presentation/components/custom/auth/oauth-buttons-pending"

export const SignInPending = (): JSX.Element => (
  <div aria-busy="true" className="flex flex-col">
    <AuthTitlePending />
    <Skeleton className="mt-3 h-lh w-4/5 scale-y-70 text-body" />
    <div className="mt-10 flex flex-col gap-6">
      <OAuthButtonsPending />
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-5">
          <AuthFieldPending />
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-body-sm">
              <Skeleton className="h-lh w-20 scale-y-70" />
              <Skeleton className="h-lh w-28 scale-y-70" />
            </div>
            <Skeleton className="h-11 w-full rounded-md" />
          </div>
        </div>
        <Skeleton className="h-11 w-full rounded-md" />
      </div>
    </div>
    <AuthFooterPending />
  </div>
)
