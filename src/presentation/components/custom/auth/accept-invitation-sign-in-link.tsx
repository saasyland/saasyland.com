import type { JSX, PropsWithChildren } from "react"

import { Link, useLocation } from "@tanstack/react-router"

import { AUTH_LINK_CLASS } from "~/src/presentation/components/custom/auth/auth-styles"

import { ROUTES } from "~/src/routes"

export const AcceptInvitationSignInLink = ({ children }: PropsWithChildren): JSX.Element => {
  const invitePage = useLocation({ select: (location) => location.href })

  return (
    <Link className={AUTH_LINK_CLASS} search={{ redirect: invitePage }} to={ROUTES.AUTH.SIGN_IN}>
      {children}
    </Link>
  )
}
