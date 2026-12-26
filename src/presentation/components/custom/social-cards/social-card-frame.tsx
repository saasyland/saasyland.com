import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { APP_DOMAIN } from "~/src/presentation/branding"

export const SocialCardFrame = ({ children, className, ...props }: ComponentProps<"div">): JSX.Element => (
  <div className={cn("relative flex size-full bg-background font-sans leading-normal text-foreground", className)} {...props}>
    <div className="field-grid absolute inset-0" />
    <div className="field-signal absolute inset-0" />
    <div className="relative flex grow flex-col px-20 py-18">
      {children}
      <span className="font-mono text-[1.5rem] tracking-[0.01em] text-muted-foreground">{APP_DOMAIN}</span>
    </div>
  </div>
)
