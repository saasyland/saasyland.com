import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"

import { userSignupsQuery } from "~/src/modules/user/use-cases/get-user-signups"

import { useDashboardPeriod } from "~/src/hooks/admin/use-dashboard-period"

import { StatFigures } from "~/src/presentation/components/custom/admin/dashboard/stat-figures"

export const SignupsStat = (): JSX.Element => {
  const period = useDashboardPeriod()
  const { previous, total } = useSuspenseQuery(userSignupsQuery({ period })).data

  return <StatFigures current={total} previous={previous.total} />
}
