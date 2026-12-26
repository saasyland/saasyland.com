import type { ComponentProps, JSX } from "react"

import type { BlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"
import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

interface PostSummaryProps extends Omit<ComponentProps<"p">, "children"> {
  readonly post: Pick<BlogPostSummary, "summary">
}

export const PostSummary = ({ className, post: { summary = "" }, ...props }: PostSummaryProps): JSX.Element | undefined => {
  if (summary === "") {
    return
  }

  return (
    <p className={cn("text-pretty text-muted-foreground", className)} {...props}>
      {summary}
    </p>
  )
}
