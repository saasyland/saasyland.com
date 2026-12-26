import type { ComponentProps, JSX } from "react"

import { createLink } from "@tanstack/react-router"
import { type VariantProps, cva } from "class-variance-authority"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

export const ctaVariants = cva(
  "inline-flex h-11 items-center justify-center gap-1.5 rounded-md px-5 text-body-sm duration-200 ease-exp focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring active:translate-y-px",
  {
    defaultVariants: {
      variant: "primary",
    },
    variants: {
      variant: {
        primary: "bg-primary font-semibold text-primary-foreground transition-[background-color,translate] hover:bg-primary/88",
        secondary:
          "group border border-border bg-card/60 font-medium text-foreground transition-[background-color,border-color,translate] hover:bg-muted",
      },
    },
  },
)

interface CtaAnchorProps extends ComponentProps<"a">, VariantProps<typeof ctaVariants> {}

const CtaAnchor = ({ children, className, variant, ...props }: CtaAnchorProps): JSX.Element => (
  <a className={cn(ctaVariants({ variant }), className)} {...props}>
    {children}
  </a>
)

export const CtaLink = createLink(CtaAnchor)
