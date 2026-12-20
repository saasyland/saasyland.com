import type { ReactNode } from "react"

import { AuthLink } from "~/src/presentation/components/custom/auth/auth-link"

import { ROUTES } from "~/src/routes"

export const AUTH_LINK_TAGS = {
  signin: (chunks: ReactNode) => <AuthLink to={ROUTES.AUTH.SIGN_IN}>{chunks}</AuthLink>,
  signup: (chunks: ReactNode) => <AuthLink to={ROUTES.AUTH.SIGN_UP}>{chunks}</AuthLink>,
}
