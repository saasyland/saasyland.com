import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { observeReveal } from "~/src/lib/landing/reveal"

const VARIANT_CLASSNAME = {
  block: "[--rise-duration:560ms] [--rise-distance:0.75rem]",
  heading: "[--rise-duration:700ms] [--rise-distance:1rem]",
  quiet: "[--rise-duration:420ms] [--rise-distance:0rem]",
} as const

interface RevealProps extends Omit<ComponentProps<"div">, "ref"> {
  readonly variant?: keyof typeof VARIANT_CLASSNAME
}

export const Reveal = ({ className, variant = "block", ...props }: RevealProps): JSX.Element => (
  <div
    className={cn(
      VARIANT_CLASSNAME[variant],
      "[--rise-delay:0ms] motion-safe:data-[reveal=hidden]:opacity-0 motion-safe:data-[reveal=revealed]:animate-rise",
      className,
    )}
    ref={observeReveal}
    {...props}
  />
)
