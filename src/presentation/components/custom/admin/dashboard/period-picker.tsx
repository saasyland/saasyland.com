import type { JSX } from "react"

import { useNavigate } from "@tanstack/react-router"

import { PERIODS, type Period } from "~/src/modules/_core/constants/time-series"

import { RangePicker } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"

import { ROUTES } from "~/src/routes"

export const PeriodPicker = ({ period }: { readonly period: Period }): JSX.Element => {
  const navigate = useNavigate()

  return (
    <RangePicker
      onChange={(option) => {
        void navigate({ replace: true, resetScroll: false, search: { period: option }, to: ROUTES.ADMIN.INDEX })
      }}
      range={period}
      ranges={PERIODS}
    />
  )
}
