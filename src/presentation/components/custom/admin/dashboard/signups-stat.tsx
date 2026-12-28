import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"

import type { TimeSeries } from "~/src/modules/_core/types/time-series"
import { userSignupsQuery } from "~/src/modules/user/use-cases/get-user-signups"

import { StatFigures } from "~/src/presentation/components/custom/admin/dashboard/stat-figures"

export const SignupsStat = ({ period }: { readonly period: TimeSeries["period"] }): JSX.Element => {
  const { previous, total } = useSuspenseQuery(userSignupsQuery({ period })).data

  return <StatFigures current={total} period={period} previous={previous.total} />
}
