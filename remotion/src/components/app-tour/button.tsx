import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"

const VARIANTS = {
  icon: "h-8 w-9 justify-center border text-foreground",
  outline: "h-8 gap-2 border bg-background px-3 text-foreground",
  primary: "h-9 gap-2 bg-foreground px-3 text-background",
} as const

interface ButtonProps extends ComponentProps<"span"> {
  readonly variant: keyof typeof VARIANTS
}

export function Button({ className, variant, ...props }: Readonly<ButtonProps>) {
  return (
    <span
      className={cn("inline-flex items-center rounded-md text-body-sm font-medium [&_svg]:size-4", VARIANTS[variant], className)}
      {...props}
    />
  )
}
