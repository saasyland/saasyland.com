import { type JSX, Suspense } from "react"

import { type QueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { CatchBoundary, Link } from "@tanstack/react-router"
import { ArrowUpRight, Clapperboard, GraduationCap, type LucideIcon, Mail, MailQuestion, Package, UsersRound } from "lucide-react"
import { useFormatter, useTranslations } from "use-intl/react"

import type { Permission } from "~/src/integrations/better-auth/auth.access"

import { courseProgressQuery } from "~/src/modules/lesson-progress/use-cases/get-course-progress"
import { newsletterSubscribersQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-newsletter-subscribers"
import { getUsersQuery } from "~/src/modules/user/use-cases/get-users"
import { getVideosQuery } from "~/src/modules/video/use-cases/get-videos"

import { usePermits } from "~/src/hooks/use-permissions"

import { polarProductsQuery } from "~/src/lib/polar-catalogue"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { ROUTES } from "~/src/routes"

interface DashboardStat {
  readonly icon: LucideIcon
  readonly label: string
  readonly permission: Permission
  readonly prefetch: (queryClient: QueryClient) => Promise<unknown>
  readonly to: string
  readonly useValue: () => number
}

export const DASHBOARD_STATS: readonly DashboardStat[] = [
  {
    icon: UsersRound,
    label: "dashboard.auth.registeredUsers",
    permission: { user: ["list"] },
    prefetch: (queryClient) => queryClient.query({ ...getUsersQuery, staleTime: "static" }),
    to: ROUTES.ADMIN.USERS.ALL,
    useValue: () => useSuspenseQuery(getUsersQuery).data.total,
  },
  {
    icon: Package,
    label: "dashboard.products.totalProducts",
    permission: { product: ["read"] },
    prefetch: (queryClient) => queryClient.query({ ...polarProductsQuery, staleTime: "static" }),
    to: ROUTES.ADMIN.PRODUCTS,
    useValue: () => useSuspenseQuery(polarProductsQuery).data.products.length,
  },
  {
    icon: MailQuestion,
    label: "dashboard.auth.pendingVerification",
    permission: { user: ["list"] },
    prefetch: (queryClient) => queryClient.query({ ...getUsersQuery, staleTime: "static" }),
    to: ROUTES.ADMIN.USERS.ALL,
    useValue: () => useSuspenseQuery(getUsersQuery).data.pendingVerification,
  },
  {
    icon: GraduationCap,
    label: "dashboard.courses.learners",
    permission: { course: ["read"] },
    prefetch: (queryClient) => queryClient.query({ ...courseProgressQuery, staleTime: "static" }),
    to: ROUTES.ADMIN.COURSES.INDEX,
    useValue: () => useSuspenseQuery(courseProgressQuery).data.learners,
  },
  {
    icon: Clapperboard,
    label: "dashboard.courses.videos",
    permission: { video: ["read"] },
    prefetch: (queryClient) => queryClient.query({ ...getVideosQuery, staleTime: "static" }),
    to: ROUTES.ADMIN.COURSES.INDEX,
    useValue: () => useSuspenseQuery(getVideosQuery).data.total,
  },
  {
    icon: Mail,
    label: "dashboard.newsletter.subscribers",
    permission: { newsletter: ["read"] },
    prefetch: (queryClient) => queryClient.query({ ...newsletterSubscribersQuery, staleTime: "static" }),
    to: ROUTES.ADMIN.NEWSLETTER.INDEX,
    useValue: () => useSuspenseQuery(newsletterSubscribersQuery).data.total,
  },
]

const StatLabel = ({ label, to }: { readonly label: string; readonly to: string }): JSX.Element => (
  <Link
    className="rounded-sm outline-none after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    to={to}
  >
    {label}
  </Link>
)

const StatTile = ({ stat }: { readonly stat: DashboardStat }): JSX.Element => {
  const t = useTranslations()
  const format = useFormatter()
  const value = stat.useValue()

  return (
    <div className="group/stat relative flex flex-col justify-between gap-4 bg-card p-4 transition-colors duration-200 ease-exp has-[a:hover]:bg-muted/40 sm:p-5">
      <dt className="flex items-start justify-between gap-3 text-body-sm text-muted-foreground transition-colors duration-200 ease-exp group-has-[a:hover]/stat:text-foreground">
        <StatLabel label={t(stat.label)} to={stat.to} />
        <span
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground"
        >
          <stat.icon className="size-4" strokeWidth={1.75} />
        </span>
      </dt>
      <dd className="flex items-end justify-between gap-3">
        <span className="text-headline-support text-foreground tabular-nums">{format.number(value)}</span>
        <ArrowUpRight
          aria-hidden
          className="size-4 text-muted-foreground opacity-0 transition-opacity duration-200 ease-exp group-has-[a:hover]/stat:opacity-100"
          strokeWidth={1.75}
        />
      </dd>
    </div>
  )
}

const StatUnavailable = ({ stat }: { readonly stat: DashboardStat }): JSX.Element => {
  const t = useTranslations()

  return (
    <div className="relative flex flex-col justify-between gap-4 bg-card p-4 sm:p-5" role="status">
      <dt className="flex items-start justify-between gap-3 text-body-sm text-muted-foreground">
        <StatLabel label={t(stat.label)} to={stat.to} />
        <span
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground"
        >
          <stat.icon className="size-4" strokeWidth={1.75} />
        </span>
      </dt>
      <dd className="text-body-sm text-muted-foreground">{t("pages.admin.dashboard.unavailable.stat")}</dd>
    </div>
  )
}

const GUARDED_STATS = DASHBOARD_STATS.map((stat) => ({ Unavailable: () => <StatUnavailable stat={stat} />, stat }))

export const DashboardStatPending = (): JSX.Element => (
  <div className="flex flex-col justify-between gap-4 bg-card p-4 sm:p-5">
    <div className="flex items-start justify-between gap-3">
      <Skeleton className="h-lh w-32 scale-y-70 text-body-sm" />
      <Skeleton className="size-8 rounded-md" />
    </div>
    <Skeleton className="h-lh w-10 scale-y-70 text-headline-support" />
  </div>
)

export const DashboardStats = (): JSX.Element => {
  const permits = usePermits()

  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg bg-border ring-1 ring-foreground/10 lg:grid-cols-3">
      {GUARDED_STATS.filter(({ stat }) => permits(stat.permission)).map(({ stat, Unavailable }) => (
        <CatchBoundary errorComponent={Unavailable} getResetKey={() => stat.label} key={stat.label}>
          <Suspense fallback={<DashboardStatPending />}>
            <StatTile stat={stat} />
          </Suspense>
        </CatchBoundary>
      ))}
    </dl>
  )
}
