import type { ComponentProps, JSX } from "react"

import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"
import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

interface PostSummaryProps extends Omit<ComponentProps<"p">, "children"> {
  readonly post: Pick<Fumadocs["blogPostSummary"], "summary">
}

export const PostSummary = ({ className, post: { summary }, ...props }: PostSummaryProps): JSX.Element | undefined => {
  if (summary) {
    return (
      <p className={cn("text-pretty text-muted-foreground", className)} {...props}>
        {summary}
      </p>
    )
  }
}
