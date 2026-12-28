import type { ReactNode } from "react"

import { Link } from "@tanstack/react-router"

import { SEO } from "~/src/modules/_core/constants/seo"

import { AUTH_LINK_CLASS } from "~/src/presentation/styles/classes/auth"

import { ROUTES } from "~/src/routes"

export const AUTH_LINK_TAGS = {
  signin: (chunks: ReactNode) => (
    <Link className={AUTH_LINK_CLASS} rel={SEO.NOFOLLOW} to={ROUTES.AUTH.SIGN_IN}>
      {chunks}
    </Link>
  ),

  signup: (chunks: ReactNode) => (
    <Link className={AUTH_LINK_CLASS} rel={SEO.NOFOLLOW} to={ROUTES.AUTH.SIGN_UP}>
      {chunks}
    </Link>
  ),
}
