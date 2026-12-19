import type { JSX } from "react"

import { useLocation } from "@tanstack/react-router"

import { authSearchSchema } from "~/src/integrations/better-auth/auth.zod"

import { redirectTierSchema } from "~/src/modules/license/license.zod"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { SignUpOrderSummaryPending } from "~/src/presentation/components/custom/app/sign-up-order-summary-pending"

interface SignUpIntroOption {
  readonly appliesTo: (redirect: string | undefined) => boolean
  readonly key: string
  readonly Pending: () => JSX.Element
}

export const SIGN_UP_INTROS = [
  {
    Pending: SignUpOrderSummaryPending,
    appliesTo: (redirect) => redirectTierSchema.safeParse(redirect).success,
    key: "orderSummary",
  },
] as const satisfies readonly SignUpIntroOption[]

export type SignUpIntroKey = (typeof SIGN_UP_INTROS)[number]["key"]

interface SignUpIntro extends SignUpIntroOption {
  readonly key: SignUpIntroKey
}

export const signUpIntroFor = (redirect: string | undefined): SignUpIntro | undefined =>
  SIGN_UP_INTROS.find((intro: SignUpIntro) => intro.appliesTo(redirect))

export const SignUpIntroPending = (): JSX.Element => {
  const redirect = useLocation({ select: (location) => authSearchSchema.parse(location.search).redirect })

  const intro = signUpIntroFor(redirect)

  if (intro === undefined) {
    return <Skeleton className="mt-3 h-lh w-4/5 scale-y-70 text-body" />
  }

  return <intro.Pending />
}
