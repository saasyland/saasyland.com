import type { JSX } from "react"

import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import type { User } from "~/src/modules/user/user.types"

import { useAuthRedirect } from "~/src/hooks/auth/use-auth-redirect"

import { ROUTES } from "~/src/routes"

interface SignInForgotPasswordLinkProps {
  readonly email: User["select"]["email"]
  readonly isEmphasized: boolean
}

export const SignInForgotPasswordLink = ({ email, isEmphasized }: SignInForgotPasswordLinkProps): JSX.Element => {
  const t = useTranslations("pages.auth.sign-in.form")

  const { redirect } = useAuthRedirect()

  return (
    <Link
      className={cn(
        "inline-flex min-h-11 items-center rounded-sm text-body-sm transition-colors duration-200 ease-exp hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        { "font-medium text-foreground underline underline-offset-4": isEmphasized, "text-muted-foreground": !isEmphasized },
      )}
      search={{ ...(Boolean(email) && { email }), redirect }}
      to={ROUTES.AUTH.FORGOT_PASSWORD}
    >
      {t("forgotPassword")}
    </Link>
  )
}
