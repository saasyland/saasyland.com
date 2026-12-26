import type { JSX, PropsWithChildren } from "react"

import { Link } from "@tanstack/react-router"

import { followAttributes } from "~/src/lib/seo/seo"

import type { ROUTES } from "~/src/routes"

interface LegalLinkProps extends PropsWithChildren {
  readonly to: typeof ROUTES.APP.LICENSE | typeof ROUTES.REFUNDS | typeof ROUTES.WITHDRAWAL
}

export const LegalLink = ({ children, to }: LegalLinkProps): JSX.Element => (
  <Link
    {...followAttributes(to)}
    className="text-foreground underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    to={to}
  >
    {children}
  </Link>
)
