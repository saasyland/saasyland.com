import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"

import type { TimeSeries } from "~/src/modules/_core/types/time-series"
import { newLearnersQuery } from "~/src/modules/lesson-progress/use-cases/get-new-learners"

import { StatFigures } from "~/src/presentation/components/custom/admin/dashboard/stat-figures"

export const NewLearnersStat = ({ period }: { readonly period: TimeSeries["period"] }): JSX.Element => {
  const { current, previous } = useSuspenseQuery(newLearnersQuery({ period })).data

  return <StatFigures current={current} period={period} previous={previous} />
}
