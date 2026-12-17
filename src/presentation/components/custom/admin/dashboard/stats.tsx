import { type JSX, Suspense } from "react"

import { type QueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { CatchBoundary, type ErrorComponentProps, Link } from "@tanstack/react-router"
import { ArrowDownRight, ArrowUpRight, Banknote, GraduationCap, type LucideIcon, MailPlus, ReceiptText, UserPlus } from "lucide-react"
import type { NumberFormatOptions } from "use-intl"
import { useFormatter, useTranslations } from "use-intl/react"

import type { Permission } from "~/src/integrations/better-auth/auth.access"

import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { PERIOD_DAYS, type Period } from "~/src/modules/_core/constants/time-series"
import { newLearnersQuery } from "~/src/modules/lesson-progress/use-cases/get-new-learners"
import { newSubscribersQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-new-subscribers"
import type { Order } from "~/src/modules/order/order.types"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"
import { userSignupsQuery } from "~/src/modules/user/use-cases/get-user-signups"

import { usePermits } from "~/src/hooks/use-permissions"

import { cn } from "~/src/lib/cn"
import { isStaleBuildError } from "~/src/lib/stale-build"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { ROUTES } from "~/src/routes"

interface StatTrend {
  readonly current: number
  readonly format?: NumberFormatOptions
  readonly previous: number
}

interface DashboardStat {
  readonly icon: LucideIcon
  readonly label: string
  readonly permission: Permission
  readonly prefetch: (queryClient: QueryClient, period: Period) => Promise<unknown>
  readonly to: string
  readonly Value: (props: { readonly period: Period }) => JSX.Element
}

const CHANGE_FORMAT = { maximumSignificantDigits: 2, signDisplay: "exceptZero", style: "percent" } as const

const COUNT_FORMAT: NumberFormatOptions = {}

const TILE_CLASS =
  "group/stat relative row-span-2 grid min-w-0 grid-rows-subgrid gap-4 bg-card p-4 sm:p-5 sm:last:odd:col-span-2 xl:last:odd:col-span-1"

const STATS_CLASS =
  "grid gap-px overflow-hidden rounded-lg bg-border ring-1 ring-foreground/10 sm:grid-cols-2 xl:grid-flow-col xl:grid-cols-none xl:auto-cols-fr"

const leadingRevenue = ({ currencies: [leading] }: Order["revenue"]): StatTrend => {
  if (!leading) {
    return { current: 0, format: { currency: DEFAULT_CURRENCY_CODE, style: "currency" }, previous: 0 }
  }

  return { current: leading.net, format: { currency: leading.currency, style: "currency" }, previous: leading.previous.net }
}

const paidOrders = ({ currencies }: Order["revenue"]): StatTrend => ({
  current: currencies.reduce((total, { orders }) => total + orders, 0),
  previous: currencies.reduce((total, { previous }) => total + previous.orders, 0),
})

interface TrendProps {
  readonly period: Period
  readonly trend: StatTrend
}

const StatChange = ({ period, trend: { current, previous } }: TrendProps): JSX.Element => {
  const t = useTranslations("pages.admin.dashboard.change")
  const format = useFormatter()
  const days = PERIOD_DAYS[period]

  if (previous === 0) {
    return <span className="text-spec text-muted-foreground">{t("none", { days })}</span>
  }

  if (current === previous) {
    return <span className="text-spec text-muted-foreground">{t("flat", { days })}</span>
  }

  const isUp = current > previous
  const Arrow = isUp ? ArrowUpRight : ArrowDownRight

  return (
    <span className="flex flex-wrap items-center gap-x-1.5 text-spec text-muted-foreground">
      <span
        className={cn("inline-flex items-center gap-0.5 font-medium tabular-nums", {
          "text-cyan-800 dark:text-ring": isUp,
          "text-red-700 dark:text-red-300": !isUp,
        })}
      >
        <Arrow aria-hidden className="size-3.5" strokeWidth={2} />
        {format.number((current - previous) / previous, CHANGE_FORMAT)}
      </span>
      {t("previous", { days })}
    </span>
  )
}

const StatFigures = ({ period, trend }: TrendProps): JSX.Element => {
  const format = useFormatter()
  const { current, format: options = COUNT_FORMAT } = trend
  const value = format.number(current, options)

  return (
    <dd className="flex flex-col gap-1.5">
      <span className="text-headline-support text-foreground tabular-nums">{value}</span>
      <StatChange period={period} trend={trend} />
    </dd>
  )
}

export const DASHBOARD_STATS: readonly DashboardStat[] = [
  {
    Value: ({ period }) => <StatFigures period={period} trend={leadingRevenue(useSuspenseQuery(revenueQuery({ period })).data)} />,
    icon: Banknote,
    label: "dashboard.payments.netRevenue",
    permission: { order: ["read"] },
    prefetch: (queryClient, period) => queryClient.query({ ...revenueQuery({ period }), staleTime: "static" }),
    to: ROUTES.ADMIN.ORDERS,
  },
  {
    Value: ({ period }) => <StatFigures period={period} trend={paidOrders(useSuspenseQuery(revenueQuery({ period })).data)} />,
    icon: ReceiptText,
    label: "dashboard.payments.paidOrders",
    permission: { order: ["read"] },
    prefetch: (queryClient, period) => queryClient.query({ ...revenueQuery({ period }), staleTime: "static" }),
    to: ROUTES.ADMIN.ORDERS,
  },
  {
    Value: ({ period }) => {
      const { previous, total } = useSuspenseQuery(userSignupsQuery({ period })).data

      return <StatFigures period={period} trend={{ current: total, previous: previous.total }} />
    },

    icon: UserPlus,
    label: "dashboard.auth.signups.title",
    permission: { user: ["list"] },
    prefetch: (queryClient, period) => queryClient.query({ ...userSignupsQuery({ period }), staleTime: "static" }),
    to: ROUTES.ADMIN.USERS.ALL,
  },
  {
    Value: ({ period }) => <StatFigures period={period} trend={useSuspenseQuery(newLearnersQuery({ period })).data} />,
    icon: GraduationCap,
    label: "dashboard.courses.newLearners",
    permission: { course: ["read"] },
    prefetch: (queryClient, period) => queryClient.query({ ...newLearnersQuery({ period }), staleTime: "static" }),
    to: ROUTES.ADMIN.COURSES.INDEX,
  },
  {
    Value: ({ period }) => <StatFigures period={period} trend={useSuspenseQuery(newSubscribersQuery({ period })).data} />,
    icon: MailPlus,
    label: "dashboard.newsletter.newSubscribers",
    permission: { newsletter: ["read"] },
    prefetch: (queryClient, period) => queryClient.query({ ...newSubscribersQuery({ period }), staleTime: "static" }),
    to: ROUTES.ADMIN.NEWSLETTER.INDEX,
  },
]

const StatLabel = ({ icon: Icon, label, to }: Pick<DashboardStat, "icon" | "label" | "to">): JSX.Element => {
  const t = useTranslations()

  return (
    <dt className="flex items-start justify-between gap-3 text-body-sm text-muted-foreground transition-colors duration-200 ease-exp group-has-[a:hover]/stat:text-foreground">
      <Link
        className="rounded-sm outline-none after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        to={to}
      >
        {t(label)}
      </Link>
      <span
        aria-hidden
        className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground"
      >
        <Icon className="size-4" strokeWidth={1.75} />
      </span>
    </dt>
  )
}

const StatTile = ({ period, stat }: { readonly period: Period; readonly stat: DashboardStat }): JSX.Element => (
  <div className={cn(TILE_CLASS, "transition-colors duration-200 ease-exp has-[a:hover]:bg-muted/40")}>
    <StatLabel icon={stat.icon} label={stat.label} to={stat.to} />
    <stat.Value period={period} />
  </div>
)

const StatUnavailable = ({ stat }: { readonly stat: DashboardStat }): JSX.Element => {
  const t = useTranslations("pages.admin.dashboard.unavailable")

  return (
    <div className={TILE_CLASS}>
      <StatLabel icon={stat.icon} label={stat.label} to={stat.to} />
      <dd className="text-body-sm text-muted-foreground">
        <output>{t("stat")}</output>
      </dd>
    </div>
  )
}

const GUARDED_STATS = DASHBOARD_STATS.map((stat) => ({
  Unavailable: ({ error }: ErrorComponentProps): JSX.Element => {
    if (isStaleBuildError(error)) {
      throw error
    }

    return <StatUnavailable stat={stat} />
  },

  stat,
}))

const DashboardStatPending = (): JSX.Element => (
  <div className={TILE_CLASS}>
    <div className="flex items-start justify-between gap-3">
      <Skeleton className="h-lh w-32 scale-y-70 text-body-sm" />
      <Skeleton className="size-8 rounded-md" />
    </div>
    <div className="flex flex-col gap-1.5">
      <Skeleton className="h-lh w-24 scale-y-70 text-headline-support" />
      <Skeleton className="h-lh w-40 max-w-full scale-y-70 text-spec" />
    </div>
  </div>
)

export const DashboardStatsPending = (): JSX.Element => {
  const permits = usePermits()

  return (
    <div className={STATS_CLASS}>
      {DASHBOARD_STATS.filter((stat) => permits(stat.permission)).map((stat) => (
        <DashboardStatPending key={stat.label} />
      ))}
    </div>
  )
}

export const DashboardStats = ({ period }: { readonly period: Period }): JSX.Element => {
  const permits = usePermits()

  return (
    <dl className={STATS_CLASS}>
      {GUARDED_STATS.filter(({ stat }) => permits(stat.permission)).map(({ stat, Unavailable }) => (
        <CatchBoundary errorComponent={Unavailable} getResetKey={() => `${stat.label}:${period}`} key={stat.label}>
          <Suspense fallback={<DashboardStatPending />}>
            <StatTile period={period} stat={stat} />
          </Suspense>
        </CatchBoundary>
      ))}
    </dl>
  )
}
