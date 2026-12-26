import type { ComponentProps } from "react"

import { Keyboard as KbdPrimitive } from "react-aria-components"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

const Kbd = ({ className, ...props }: ComponentProps<"kbd">) => (
  <KbdPrimitive
    data-slot="kbd"
    className={cn(
      "pointer-events-none inline-flex h-5 w-fit min-w-5 items-center justify-center gap-1 rounded-sm bg-muted px-1 font-sans text-label text-muted-foreground select-none in-data-[slot=tooltip-content]:bg-background/20 in-data-[slot=tooltip-content]:text-background dark:in-data-[slot=tooltip-content]:bg-background/10 [&_svg:not([class*='size-'])]:size-3",
      className,
    )}
    {...props}
  />
)

const KbdGroup = ({ className, ...props }: ComponentProps<"div">) => (
  <KbdPrimitive data-slot="kbd-group" className={cn("inline-flex items-center gap-1", className)} {...props} />
)

export { Kbd, KbdGroup }
