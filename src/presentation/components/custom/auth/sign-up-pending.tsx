import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { AuthFieldPending } from "~/src/presentation/components/custom/auth/auth-field-pending"
import { AuthFooterPending } from "~/src/presentation/components/custom/auth/auth-footer-pending"
import { AuthTitlePending } from "~/src/presentation/components/custom/auth/auth-title-pending"
import { OAuthButtonsPending } from "~/src/presentation/components/custom/auth/oauth-buttons-pending"
import { PasswordRequirementsPending } from "~/src/presentation/components/custom/auth/password-requirements-pending"
import { SignUpIntroPending } from "~/src/presentation/components/custom/auth/sign-up-intro-pending"
import { SignUpConsentPending } from "~/src/presentation/components/custom/sign-up-consent"

export const SignUpPending = (): JSX.Element => (
  <div aria-busy="true" className="flex flex-col">
    <AuthTitlePending />
    <SignUpIntroPending />
    <div className="mt-10 flex flex-col gap-6">
      <OAuthButtonsPending />
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-5">
          <AuthFieldPending />
          <AuthFieldPending />
          <AuthFieldPending />
        </div>
        <PasswordRequirementsPending />
        <Skeleton className="h-11 w-full rounded-md" />
      </div>
      <SignUpConsentPending />
    </div>
    <AuthFooterPending />
  </div>
)
