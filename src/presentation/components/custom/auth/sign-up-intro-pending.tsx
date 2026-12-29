import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"

import { ACCOUNT } from "~/src/modules/account/account.constants"
import type { Account } from "~/src/modules/account/account.types"

import { signUpIntroFor } from "~/src/lib/account/sign-up-intro"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { SignUpOrderSummaryPending } from "~/src/presentation/components/custom/auth/sign-up-order-summary-pending"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.AUTH.SIGN_UP)

const INTROS_PENDING: Readonly<Record<Account["signUpIntro"], JSX.Element>> = {
  [ACCOUNT.SIGN_UP_INTRO.ORDER_SUMMARY]: <SignUpOrderSummaryPending />,
}

export const SignUpIntroPending = (): JSX.Element => {
  const { redirect } = route.useSearch()

  const intro = signUpIntroFor(redirect)

  if (intro) {
    return INTROS_PENDING[intro.key]
  }

  return <Skeleton className="mt-3 h-lh w-4/5 scale-y-70 text-body" />
}
