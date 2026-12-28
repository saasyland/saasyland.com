import type { JSX } from "react"

import { useLocation } from "@tanstack/react-router"

import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

import { ACCOUNT } from "~/src/modules/account/account.constants"
import type { Account } from "~/src/modules/account/account.types"

import { signUpIntroFor } from "~/src/lib/account/sign-up-intro"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { SignUpOrderSummaryPending } from "~/src/presentation/components/custom/auth/sign-up-order-summary-pending"

type IntroPendingComponent = () => JSX.Element

const INTROS_PENDING: Readonly<Record<Account["signUpIntro"], IntroPendingComponent>> = {
  [ACCOUNT.SIGN_UP_INTRO.ORDER_SUMMARY]: SignUpOrderSummaryPending,
}

export const SignUpIntroPending = (): JSX.Element => {
  const redirect = useLocation({ select: (location) => authZodSchemas.authSearch.parse(location.search).redirect })

  const intro = signUpIntroFor(redirect)

  if (intro) {
    const IntroPending: IntroPendingComponent = INTROS_PENDING[intro.key]

    return <IntroPending />
  }

  return <Skeleton className="mt-3 h-lh w-4/5 scale-y-70 text-body" />
}
