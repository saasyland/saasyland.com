import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { SignUpOrderSummary } from "~/src/presentation/components/custom/app/sign-up-order-summary"
import { type SignUpIntroKey, signUpIntroFor } from "~/src/presentation/components/custom/auth/sign-up-intro-pending"

const INTROS: Readonly<Record<SignUpIntroKey, (props: Readonly<{ redirect: string | undefined }>) => JSX.Element>> = {
  orderSummary: SignUpOrderSummary,
}

const route = getRouteApi("/auth/sign-up")

export const SignUpIntro = (): JSX.Element => {
  const t = useTranslations("pages.auth.sign-up")

  const { redirect } = route.useSearch()

  const intro = signUpIntroFor(redirect)

  if (intro === undefined) {
    return <p className="mt-3 text-body text-pretty text-muted-foreground">{t("form.description")}</p>
  }

  const Intro = INTROS[intro.key]

  return <Intro redirect={redirect} />
}
