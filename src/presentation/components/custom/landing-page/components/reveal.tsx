import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/lib/cn"
import { observeReveal } from "~/src/lib/reveal"

type RevealVariant = "block" | "heading" | "quiet"

const VARIANT_CLASSNAME: Record<RevealVariant, string> = {
  block: "[--rise-duration:560ms] [--rise-distance:0.75rem]",
  heading: "[--rise-duration:700ms] [--rise-distance:1rem]",
  quiet: "[--rise-duration:420ms] [--rise-distance:0rem]",
}

interface RevealProps extends Omit<ComponentProps<"div">, "ref"> {
  readonly delay?: number
  readonly variant?: RevealVariant
}

export const Reveal = ({ className, delay = 0, style, variant = "block", ...props }: RevealProps): JSX.Element => (
  <div
    className={cn(
      VARIANT_CLASSNAME[variant],
      "motion-safe:data-[reveal=hidden]:opacity-0 motion-safe:data-[reveal=revealed]:animate-rise",
      className,
    )}
    ref={observeReveal}
    style={{ animationDelay: `${delay}ms`, animationFillMode: "backwards", ...style }}
    {...props}
  />
)
