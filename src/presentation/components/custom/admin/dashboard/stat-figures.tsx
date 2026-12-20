import type { ComponentProps, JSX } from "react"

import type { NumberFormatOptions } from "use-intl"
import { useFormatter } from "use-intl/react"

import { StatChange } from "~/src/presentation/components/custom/admin/dashboard/stat-change"

const COUNT_FORMAT: NumberFormatOptions = {}

interface StatFiguresProps extends ComponentProps<typeof StatChange> {
  readonly numberFormat?: NumberFormatOptions
}

export const StatFigures = ({ numberFormat = COUNT_FORMAT, ...change }: StatFiguresProps): JSX.Element => {
  const format = useFormatter()

  return (
    <dd className="flex flex-col gap-1.5">
      <span className="text-headline-support text-foreground tabular-nums">{format.number(change.current, numberFormat)}</span>
      <StatChange {...change} />
    </dd>
  )
}
