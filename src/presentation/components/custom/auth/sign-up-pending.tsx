import type { JSX } from "react"

import { AccountFormPending } from "~/src/presentation/components/custom/auth/account-form-pending"
import { AuthFooterPending } from "~/src/presentation/components/custom/auth/auth-footer-pending"
import { AuthTitlePending } from "~/src/presentation/components/custom/auth/auth-title-pending"
import { OAuthButtonsPending } from "~/src/presentation/components/custom/auth/oauth-buttons-pending"
import { SignUpConsentPending } from "~/src/presentation/components/custom/auth/sign-up-consent-pending"
import { SignUpIntroPending } from "~/src/presentation/components/custom/auth/sign-up-intro-pending"

export const SignUpPending = (): JSX.Element => (
  <div aria-busy="true" className="flex flex-col">
    <AuthTitlePending />
    <SignUpIntroPending />
    <div className="mt-10 flex flex-col gap-6">
      <OAuthButtonsPending />
      <AccountFormPending />
      <SignUpConsentPending />
    </div>
    <AuthFooterPending />
  </div>
)
