import type { ComponentProps, JSX } from "react"

export const PostFinderLabel = (props: Omit<ComponentProps<"p">, "className">): JSX.Element => (
  <p className="text-label text-muted-foreground uppercase" {...props} />
)
