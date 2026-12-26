import type { JSX, PropsWithChildren } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

interface MarqueeProps extends PropsWithChildren {
  readonly isReversed?: boolean
}

export const Marquee = ({ children, isReversed = false }: MarqueeProps): JSX.Element => (
  <div className="relative min-w-0 flex-1 overflow-hidden py-5">
    <div
      className={cn("flex w-max animate-marquee items-center focus-within:paused hover:paused motion-reduce:paused", {
        "animation-duration-[48s] direction-reverse": isReversed,
      })}
    >
      <div className="flex items-center">{children}</div>
      <div aria-hidden className="flex items-center">
        {children}
      </div>
    </div>

    <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-linear-to-r from-background to-transparent md:w-24" />
    <div
      aria-hidden
      className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-linear-to-l from-background to-transparent md:w-24"
    />
  </div>
)
