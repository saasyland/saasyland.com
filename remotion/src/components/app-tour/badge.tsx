import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"

const VARIANTS = {
  accent: "border-ring/30 bg-ring/10 text-ring",
  destructive: "border-destructive/25 bg-destructive/10 text-red-300",
  warning: "border-amber-500/25 bg-amber-500/10 text-amber-400",
} as const

interface BadgeProps extends ComponentProps<"span"> {
  readonly variant: keyof typeof VARIANTS
}

export function Badge({ className, variant, ...props }: Readonly<BadgeProps>) {
  return (
    <span
      className={cn("inline-flex h-5.5 items-center rounded-md border px-2.5 text-label tracking-normal", VARIANTS[variant], className)}
      {...props}
    />
  )
}
