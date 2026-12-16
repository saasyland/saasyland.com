import type { JSX, ReactNode } from "react"

import { Link } from "@tanstack/react-router"

import { NOFOLLOW } from "~/src/modules/_core/constants/seo"

import { useAuthRedirect } from "~/src/hooks/use-auth-redirect"

import { ROUTES } from "~/src/routes"

const AUTH_LINK_CLASS = "font-medium text-foreground underline-offset-4 transition-colors duration-200 ease-exp hover:text-muted-foreground"

const AuthLink = ({
  children,
  to,
}: {
  readonly children: ReactNode
  readonly to: typeof ROUTES.AUTH.SIGN_IN | typeof ROUTES.AUTH.SIGN_UP
}): JSX.Element => {
  const { redirect } = useAuthRedirect()

  return (
    <Link className={AUTH_LINK_CLASS} rel={NOFOLLOW} search={{ redirect }} to={to}>
      {children}
    </Link>
  )
}

export const AUTH_LINK_TAGS = {
  signin: (chunks: ReactNode) => <AuthLink to={ROUTES.AUTH.SIGN_IN}>{chunks}</AuthLink>,
  signup: (chunks: ReactNode) => <AuthLink to={ROUTES.AUTH.SIGN_UP}>{chunks}</AuthLink>,
}
