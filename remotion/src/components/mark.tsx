import { APP_LOGO_PATH } from "../../../src/presentation/branding"

import type { ComponentProps } from "react"

import { cn } from "../lib/cn"

export function Mark({ className, ...props }: Readonly<ComponentProps<"svg">>) {
  return (
    <svg aria-hidden className={cn("fill-foreground", className)} viewBox="0 0 24 24" {...props}>
      <path d={APP_LOGO_PATH} />
    </svg>
  )
}
