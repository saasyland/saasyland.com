import type { ComponentProps, JSX } from "react"

import { Link } from "react-email"

import { cn } from "~/src/lib/cn"

export const EmailLink = ({ className, ...props }: ComponentProps<typeof Link>): JSX.Element => (
  <Link className={cn("text-neutral-900 underline", className)} {...props} />
)
