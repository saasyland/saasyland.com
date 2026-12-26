import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

interface UnavailableNoticeProps extends Omit<ComponentProps<"output">, "children" | "title"> {
  readonly description: string
  readonly title: string
}

export const UnavailableNotice = ({ className, description, title, ...props }: UnavailableNoticeProps): JSX.Element => (
  <output className={cn("block rounded-lg border border-amber-500/25 bg-amber-500/10 p-3 text-sm", className)} {...props}>
    <span className="block font-medium text-foreground">{title}</span>
    <span className="mt-1 block text-muted-foreground">{description}</span>
  </output>
)
