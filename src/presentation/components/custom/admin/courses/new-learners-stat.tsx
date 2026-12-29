import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"

import { newLearnersQuery } from "~/src/modules/lesson-progress/use-cases/get-new-learners"

import { useDashboardPeriod } from "~/src/hooks/admin/use-dashboard-period"

import { StatFigures } from "~/src/presentation/components/custom/admin/dashboard/stat-figures"

export const NewLearnersStat = (): JSX.Element => {
  const period = useDashboardPeriod()
  const { current, previous } = useSuspenseQuery(newLearnersQuery({ period })).data

  return <StatFigures current={current} previous={previous} />
}
