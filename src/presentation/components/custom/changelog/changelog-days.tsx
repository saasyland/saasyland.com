import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

export const ChangelogDays = ({ className, ...props }: ComponentProps<"div">): JSX.Element => (
  <div
    className={cn(
      "[&_li>a[aria-label]]:text-body-sm [&_li>a[aria-label]]:font-normal [&_li>a[aria-label]]:whitespace-nowrap [&_li>a[aria-label]]:text-muted-foreground [&_li>a[aria-label]]:tabular-nums [&_li>a[aria-label]]:underline [&_li>a[aria-label]]:decoration-muted-foreground/40 [&_li>a[aria-label]]:decoration-auto [&_li>a[aria-label]]:underline-offset-4 [&_li>a[aria-label]]:opacity-100 [&_li>a[aria-label]]:transition-colors [&_li>a[aria-label]]:duration-200 [&_li>a[aria-label]]:ease-exp [&_li>a[aria-label]]:hover:text-foreground [&_li>a[aria-label]]:hover:decoration-current [&_li>a[aria-label]]:motion-reduce:transition-none",
      className,
    )}
    {...props}
  />
)
