import type { JSX, ReactNode } from "react"

import { Button } from "react-email"

import { cn } from "~/src/lib/cn"

interface EmailButtonProps {
  readonly children: ReactNode
  readonly className?: string
  readonly href: string
}

export const EmailButton = ({ children, className, href }: Readonly<EmailButtonProps>): JSX.Element => (
  <Button
    className={cn("box-border rounded-md bg-neutral-900 px-5 py-3 text-center text-base text-white no-underline", className)}
    href={href}
  >
    {children}
  </Button>
)
