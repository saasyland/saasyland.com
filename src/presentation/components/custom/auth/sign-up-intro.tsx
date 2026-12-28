import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { ACCOUNT } from "~/src/modules/account/account.constants"
import type { Account } from "~/src/modules/account/account.types"

import { signUpIntroFor } from "~/src/lib/account/sign-up-intro"

import { SignUpOrderSummary } from "~/src/presentation/components/custom/auth/sign-up-order-summary"

type IntroComponent = (props: Readonly<{ redirect: string }>) => JSX.Element

const INTROS: Readonly<Record<Account["signUpIntro"], IntroComponent>> = {
  [ACCOUNT.SIGN_UP_INTRO.ORDER_SUMMARY]: SignUpOrderSummary,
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
