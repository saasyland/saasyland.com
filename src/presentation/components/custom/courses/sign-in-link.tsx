import type { JSX, PropsWithChildren } from "react"

import { Link, useLocation } from "@tanstack/react-router"

import { NOFOLLOW } from "~/src/modules/_core/constants/seo"

import { LOCKED_LESSON_LINK_CLASS } from "~/src/presentation/components/custom/courses/course-styles"

import { ROUTES } from "~/src/routes"

export const SignInLink = ({ children }: PropsWithChildren): JSX.Element => {
  const redirect = useLocation({ select: (location) => location.publicHref })

  return (
    <Link className={LOCKED_LESSON_LINK_CLASS} rel={NOFOLLOW} search={{ redirect }} to={ROUTES.AUTH.SIGN_IN}>
      {children}
    </Link>
  )
}
