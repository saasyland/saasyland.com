import type { JSX } from "react"

import { useLocation } from "@tanstack/react-router"

import { authSearchSchema } from "~/src/integrations/better-auth/auth.zod"

import { type SignUpIntroKey, signUpIntroFor } from "~/src/lib/sign-up-intro"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { SignUpOrderSummaryPending } from "~/src/presentation/components/custom/app/sign-up-order-summary-pending"

type IntroPendingComponent = () => JSX.Element

const INTROS_PENDING: Readonly<Record<SignUpIntroKey, IntroPendingComponent>> = {
  orderSummary: SignUpOrderSummaryPending,
}

export const SignUpIntroPending = (): JSX.Element => {
  const redirect = useLocation({ select: (location) => authSearchSchema.parse(location.search).redirect })

  const intro = signUpIntroFor(redirect)

  if (intro === undefined) {
    return <Skeleton className="mt-3 h-lh w-4/5 scale-y-70 text-body" />
  }

  const IntroPending: IntroPendingComponent = INTROS_PENDING[intro.key]

  return <IntroPending />
}
