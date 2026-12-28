import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"

import type { TimeSeries } from "~/src/modules/_core/types/time-series"
import { newSubscribersQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-new-subscribers"

import { StatFigures } from "~/src/presentation/components/custom/admin/dashboard/stat-figures"

export const NewSubscribersStat = ({ period }: { readonly period: TimeSeries["period"] }): JSX.Element => {
  const { current, previous } = useSuspenseQuery(newSubscribersQuery({ period })).data

  return <StatFigures current={current} period={period} previous={previous} />
}
