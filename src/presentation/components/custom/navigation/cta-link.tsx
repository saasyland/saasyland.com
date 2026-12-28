import type { ComponentProps, JSX } from "react"

import { createLink } from "@tanstack/react-router"
import type { VariantProps } from "class-variance-authority"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { ctaVariants } from "~/src/presentation/styles/classes/cta"

interface CtaAnchorProps extends ComponentProps<"a">, VariantProps<typeof ctaVariants> {}

const CtaAnchor = ({ children, className, variant, ...props }: CtaAnchorProps): JSX.Element => (
  <a className={cn(ctaVariants({ variant }), className)} {...props}>
    {children}
  </a>
)

export const CtaLink = createLink(CtaAnchor)
