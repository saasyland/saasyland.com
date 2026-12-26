import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

interface DetailRowProps extends ComponentProps<"dd"> {
  readonly term: string
}

export const DetailRow = ({ className, term, ...props }: DetailRowProps): JSX.Element => (
  <div className="flex items-center justify-between gap-4 py-2.5">
    <dt className="text-muted-foreground">{term}</dt>
    <dd className={cn("text-right text-foreground", className)} {...props} />
  </div>
)
