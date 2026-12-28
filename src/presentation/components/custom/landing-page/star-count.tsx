import type { JSX } from "react"

import { STAR_COUNT } from "~/src/modules/_core/constants/star-count"

import { useFormat } from "~/src/hooks/intl/use-format"
import { useStarCount } from "~/src/hooks/site/use-star-count"

export const StarCount = (): JSX.Element => {
  const format = useFormat()
  const stars = useStarCount()

  return (
    <span
      {...{ [STAR_COUNT.SLOT]: "" }}
      className="leading-none empty:inline-block empty:h-[1em] empty:w-[3ch] empty:animate-pulse empty:rounded-sm empty:bg-muted"
    >
      {typeof stars === "number" && format.number(stars)}
    </span>
  )
}
