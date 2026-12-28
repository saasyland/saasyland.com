import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"

import { newSubscribersQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-new-subscribers"

import { useDashboardPeriod } from "~/src/hooks/admin/use-dashboard-period"

import { StatFigures } from "~/src/presentation/components/custom/admin/dashboard/stat-figures"

export const NewSubscribersStat = (): JSX.Element => {
  const period = useDashboardPeriod()
  const { current, previous } = useSuspenseQuery(newSubscribersQuery({ period })).data

  return <StatFigures current={current} previous={previous} />
}
