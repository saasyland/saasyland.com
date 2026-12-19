import type { JSX } from "react"

import { useFormatter } from "use-intl/react"

import { useStarCount } from "~/src/hooks/use-star-count"

import { STAR_COUNT_SLOT } from "~/src/data/repository-stars"

export const StarCount = (): JSX.Element => {
  const format = useFormatter()
  const stars = useStarCount()

  return (
    <span
      {...{ [STAR_COUNT_SLOT]: "" }}
      className="leading-none empty:inline-block empty:h-[1em] empty:w-[3ch] empty:animate-pulse empty:rounded-sm empty:bg-muted"
    >
      {typeof stars === "number" && format.number(stars)}
    </span>
  )
}
