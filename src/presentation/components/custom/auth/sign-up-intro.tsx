import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { SignUpOrderSummary } from "~/src/presentation/components/custom/app/sign-up-order-summary"
import { SIGN_UP_INTROS, type SignUpIntroEntry, type SignUpIntroKey } from "~/src/presentation/components/custom/auth/sign-up-intro-pending"

type IntroComponent = (props: Readonly<{ redirect: string | undefined }>) => JSX.Element

const INTROS: Readonly<Record<SignUpIntroKey, IntroComponent>> = {
  orderSummary: SignUpOrderSummary,
}

const route = getRouteApi("/auth/sign-up")

export const SignUpIntro = (): JSX.Element => {
  const t = useTranslations("pages.auth.sign-up")

  const { redirect } = route.useSearch()

  const intro = SIGN_UP_INTROS.find((option: SignUpIntroEntry) => option.appliesTo(redirect))

  if (intro === undefined) {
    return <p className="mt-3 text-body text-pretty text-muted-foreground">{t("form.description")}</p>
  }

  const Intro: IntroComponent = INTROS[intro.key]

  return <Intro redirect={redirect} />
}
