import { type JSX, Suspense } from "react"

import { type QueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { CatchBoundary } from "@tanstack/react-router"
import { Banknote, GraduationCap, type LucideIcon, MailPlus, ReceiptText, UserPlus } from "lucide-react"

import { type Permission, hasPermission } from "~/src/integrations/better-auth/auth.access"

import type { Period } from "~/src/modules/_core/constants/time-series"
import { newLearnersQuery } from "~/src/modules/lesson-progress/use-cases/get-new-learners"
import { newSubscribersQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-new-subscribers"
import { netRevenueTrend, paidOrdersTrend } from "~/src/modules/order/order.revenue-trends"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"
import { userSignupsQuery } from "~/src/modules/user/use-cases/get-user-signups"

import { useRole } from "~/src/hooks/use-role"

import { StatFigures } from "~/src/presentation/components/custom/admin/dashboard/stat-figures"
import { StatFiguresPending } from "~/src/presentation/components/custom/admin/dashboard/stat-figures-pending"
import { StatTile } from "~/src/presentation/components/custom/admin/dashboard/stat-tile"
import { StatUnavailable } from "~/src/presentation/components/custom/admin/dashboard/stat-unavailable"

import { DASHBOARD_STATS_CLASS } from "~/src/presentation/styles/classes/dashboard"

import { ROUTES } from "~/src/routes"

interface DashboardStat {
  readonly icon: LucideIcon
  readonly label: string
  readonly permission: Permission
  readonly prefetch: (input: { readonly period: Period; readonly queryClient: QueryClient }) => Promise<unknown>
  readonly to: string
  readonly Value: (props: { readonly period: Period }) => JSX.Element
}

export const DASHBOARD_STATS: readonly DashboardStat[] = [
  {
    Value: ({ period }) => <StatFigures period={period} {...netRevenueTrend(useSuspenseQuery(revenueQuery({ period })).data)} />,
    icon: Banknote,
    label: "dashboard.payments.netRevenue",
    permission: { order: ["read"] },
    prefetch: ({ period, queryClient }) => queryClient.query({ ...revenueQuery({ period }), staleTime: "static" }),
    to: ROUTES.ADMIN.ORDERS,
  },
  {
    Value: ({ period }) => <StatFigures period={period} {...paidOrdersTrend(useSuspenseQuery(revenueQuery({ period })).data)} />,
    icon: ReceiptText,
    label: "dashboard.payments.paidOrders",
    permission: { order: ["read"] },
    prefetch: ({ period, queryClient }) => queryClient.query({ ...revenueQuery({ period }), staleTime: "static" }),
    to: ROUTES.ADMIN.ORDERS,
  },
  {
    Value: ({ period }) => {
      const { previous, total } = useSuspenseQuery(userSignupsQuery({ period })).data

      return <StatFigures current={total} period={period} previous={previous.total} />
    },

    icon: UserPlus,
    label: "dashboard.auth.signups.title",
    permission: { user: ["list"] },
    prefetch: ({ period, queryClient }) => queryClient.query({ ...userSignupsQuery({ period }), staleTime: "static" }),
    to: ROUTES.ADMIN.USERS.ALL,
  },
  {
    Value: ({ period }) => <StatFigures period={period} {...useSuspenseQuery(newLearnersQuery({ period })).data} />,
    icon: GraduationCap,
    label: "dashboard.courses.newLearners",
    permission: { course: ["read"] },
    prefetch: ({ period, queryClient }) => queryClient.query({ ...newLearnersQuery({ period }), staleTime: "static" }),
    to: ROUTES.ADMIN.COURSES.INDEX,
  },
  {
    Value: ({ period }) => <StatFigures period={period} {...useSuspenseQuery(newSubscribersQuery({ period })).data} />,
    icon: MailPlus,
    label: "dashboard.newsletter.newSubscribers",
    permission: { newsletter: ["read"] },
    prefetch: ({ period, queryClient }) => queryClient.query({ ...newSubscribersQuery({ period }), staleTime: "static" }),
    to: ROUTES.ADMIN.NEWSLETTER.INDEX,
  },
]

export const DashboardStats = ({ period }: { readonly period: Period }): JSX.Element => {
  const role = useRole()

  return (
    <dl className={DASHBOARD_STATS_CLASS}>
      {DASHBOARD_STATS.filter(({ permission }) => hasPermission({ permission, role })).map((stat) => (
        <StatTile icon={<stat.icon className="size-4" strokeWidth={1.75} />} key={stat.label} label={stat.label} to={stat.to}>
          <CatchBoundary errorComponent={StatUnavailable} getResetKey={() => `${stat.label}:${period}`}>
            <Suspense fallback={<StatFiguresPending />}>
              <stat.Value period={period} />
            </Suspense>
          </CatchBoundary>
        </StatTile>
      ))}
    </dl>
  )
}
