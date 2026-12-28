import type { JSX } from "react"

import * as m from "motion/react-m"

import { useAnimatedCount } from "~/src/hooks/site/use-animated-count"

export const CliRunCount = ({ value }: Readonly<{ value: number }>): JSX.Element => {
  const count = useAnimatedCount(value)

  return <m.span className="tabular-nums">{count}</m.span>
}
