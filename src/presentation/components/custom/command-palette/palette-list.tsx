import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { CommandList } from "~/src/presentation/components/shadcn/command"

export const PaletteList = ({ className, ...props }: ComponentProps<typeof CommandList>): JSX.Element => (
  <CommandList
    className={cn("custom-scrollbar max-h-none min-h-0 flex-1 scroll-py-2 overflow-y-auto overscroll-contain p-2", className)}
    {...props}
  />
)
