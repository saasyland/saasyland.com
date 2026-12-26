import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { type SignUpIntroKey, signUpIntroFor } from "~/src/lib/account/sign-up-intro"

import { SignUpOrderSummary } from "~/src/presentation/components/custom/auth/sign-up-order-summary"

type IntroComponent = (props: Readonly<{ redirect: string }>) => JSX.Element

const INTROS: Readonly<Record<SignUpIntroKey, IntroComponent>> = {
  orderSummary: SignUpOrderSummary,
}

const route = getRouteApi("/auth/sign-up")

export const SignUpIntro = (): JSX.Element => {
  const t = useTranslations("pages.auth.sign-up")

  const { redirect = "" } = route.useSearch()

  const intro = signUpIntroFor(redirect)

  if (intro) {
    const Intro: IntroComponent = INTROS[intro.key]

    return <Intro redirect={redirect} />
  }

  return <p className="mt-3 text-body text-pretty text-muted-foreground">{t("form.description")}</p>
}
