import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/lib/cn"

import { CommandGroup } from "~/src/presentation/components/shadcn/command"

export const PaletteGroup = ({ className, ...props }: ComponentProps<typeof CommandGroup>): JSX.Element => (
  <CommandGroup className={cn("p-0 pb-2 last:pb-0", className)} {...props} />
)
