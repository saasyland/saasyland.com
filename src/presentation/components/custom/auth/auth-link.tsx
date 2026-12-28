import type { JSX, PropsWithChildren } from "react"

import { Link } from "@tanstack/react-router"

import { SEO } from "~/src/modules/_core/constants/seo"

import { useAuthRedirect } from "~/src/hooks/auth/use-auth-redirect"

import { AUTH_LINK_CLASS } from "~/src/presentation/styles/classes/auth"

import type { ROUTES } from "~/src/routes"

interface AuthLinkProps {
  readonly to: typeof ROUTES.AUTH.SIGN_IN | typeof ROUTES.AUTH.SIGN_UP
}

export const AuthLink = ({ children, to }: Readonly<PropsWithChildren<AuthLinkProps>>): JSX.Element => {
  const { redirect } = useAuthRedirect()

  return (
    <Link className={AUTH_LINK_CLASS} rel={SEO.NOFOLLOW} search={{ redirect }} to={to}>
      {children}
    </Link>
  )
}
