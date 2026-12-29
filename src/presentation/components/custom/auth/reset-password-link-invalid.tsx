import type { JSX } from "react"

import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { buttonVariants } from "~/src/presentation/components/shadcn/button"

import { AuthError } from "~/src/presentation/components/custom/auth/auth-error"

import { AUTH_FIELD_CLASSES } from "~/src/presentation/styles/classes/auth"

import { ROUTES } from "~/src/routes"

export const ResetPasswordLinkInvalid = (): JSX.Element => {
  const t = useTranslations("pages.auth.reset-password.form")

  return (
    <>
      <AuthError message={t("invalidToken")} />
      <Link className={cn(buttonVariants(), AUTH_FIELD_CLASSES.SUBMIT)} to={ROUTES.AUTH.FORGOT_PASSWORD}>
        {t("requestNewLink")}
      </Link>
    </>
  )
}
