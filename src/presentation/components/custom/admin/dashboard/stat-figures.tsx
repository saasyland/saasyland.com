import type { ComponentProps, JSX } from "react"

import type { Currency } from "~/src/modules/_core/types/currency"

import { useFormat } from "~/src/hooks/intl/use-format"

import { StatChange } from "~/src/presentation/components/custom/admin/dashboard/stat-change"

interface StatFiguresProps extends ComponentProps<typeof StatChange> {
  readonly currency?: Currency["code"]
}

export const StatFigures = ({ currency, ...change }: StatFiguresProps): JSX.Element => {
  const format = useFormat()

  return (
    <dd className="flex flex-col gap-1.5">
      <span className="text-headline-support text-foreground tabular-nums">
        {currency ? format.currency({ amount: change.current, currency }) : format.number(change.current)}
      </span>
      <StatChange {...change} />
    </dd>
  )
}
