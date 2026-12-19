import type { JSX } from "react"

import { BUSINESS_PROFILE_PERMISSION } from "~/src/modules/business-profile/business-profile.constants"

import { useCanOpen, usePermits } from "~/src/hooks/use-permissions"

import { ADMIN_DASHBOARD_ACTIONS } from "~/src/data/navigation"
import { DATA_GRID_ACTIONS_SIZE } from "~/src/presentation/theme/layout"

import { Card, CardContent, CardHeader } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { DashboardChartsPending } from "~/src/presentation/components/custom/admin/dashboard/charts-pending"
import { DashboardPanelsPending } from "~/src/presentation/components/custom/admin/dashboard/panels-pending"
import { DashboardStatsPending } from "~/src/presentation/components/custom/admin/dashboard/stats"
import { RowActionPending } from "~/src/presentation/components/custom/admin/pending-blocks"
import { UserProfileSectionsPending } from "~/src/presentation/components/custom/admin/users/user-profile-sections-pending"
import { DataGridPending } from "~/src/presentation/components/custom/data-grid/data-grid-pending"
import { PageHeaderPending } from "~/src/presentation/components/custom/page-header"
import { SettingsSectionsPending } from "~/src/presentation/components/custom/settings/settings-pending"

export const ADMIN_USER_DETAILS = ["role", "status", "emailVerified", "twoFactorEnabled", "timezone", "createdAt", "updatedAt"] as const

export const USER_COLUMN_SIZES = {
  createdAt: 272,
  emailVerified: 168,
  role: 136,
  status: 144,
  timezone: 248,
  twoFactorEnabled: 184,
  updatedAt: 272,
  user: 280,
} as const

export const AUDIT_LOG_COLUMN_SIZES = {
  account: 240,
  action: 200,
  country: 152,
  createdAt: 232,
  details: 248,
} as const

export const INVITATION_COLUMN_SIZES = {
  date: 192,
  email: 264,
  invitedBy: 192,
  role: 128,
  status: 144,
} as const

export const AdminDashboardPending = (): JSX.Element => {
  const canOpen = useCanOpen()

  return (
    <div aria-busy="true" className="flex w-full flex-col gap-8 pb-8">
      <PageHeaderPending actions={ADMIN_DASHBOARD_ACTIONS.filter((action) => canOpen(action.to)).length + 1} />
      <div className="flex flex-col gap-6">
        <DashboardStatsPending />
        <DashboardChartsPending />
      </div>
      <DashboardPanelsPending />
    </div>
  )
}

export const AdminSettingsPending = (): JSX.Element => {
  const permits = usePermits()

  return (
    <div aria-busy="true" className="flex w-full flex-col gap-8 pb-8">
      <PageHeaderPending />
      <SettingsSectionsPending hasBusiness={permits(BUSINESS_PROFILE_PERMISSION)} />
    </div>
  )
}

const UserPending = (): JSX.Element => (
  <div className="flex items-center gap-3">
    <Skeleton className="size-8 shrink-0 rounded-full" />
    <div className="flex min-w-0 flex-col">
      <Skeleton className="h-lh w-24 scale-y-70" />
      <Skeleton className="h-lh w-40 scale-y-70 text-spec" />
    </div>
  </div>
)

const USER_PENDING_COLUMNS = [
  { cell: <UserPending />, id: "user", width: USER_COLUMN_SIZES.user },
  { cell: <Skeleton className="h-lh w-16 scale-y-70 text-sm" />, id: "role", width: USER_COLUMN_SIZES.role },
  { cell: <Skeleton className="h-5.5 w-16 rounded-md" />, id: "status", width: USER_COLUMN_SIZES.status },
  { cell: <Skeleton className="h-lh w-8 scale-y-70 text-sm" />, id: "emailVerified", width: USER_COLUMN_SIZES.emailVerified },
  { cell: <Skeleton className="h-lh w-36 scale-y-70 text-sm" />, id: "createdAt", width: USER_COLUMN_SIZES.createdAt },
] as const

export const AdminUsersAllPending = (): JSX.Element => (
  <div aria-busy="true" className="flex min-h-0 w-full flex-1 flex-col gap-4">
    <div className="flex justify-end">
      <Skeleton className="h-10 w-25 rounded-md" />
    </div>
    <DataGridPending actionsWidth={DATA_GRID_ACTIONS_SIZE} columns={USER_PENDING_COLUMNS} isSelectable />
  </div>
)

export const AdminUserProfilePending = (): JSX.Element => (
  <div aria-busy="true" className="flex min-h-0 w-full flex-1 flex-col gap-6 pb-6">
    <div className="flex items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-4">
        <Skeleton className="size-12 shrink-0 rounded-full" />
        <div className="min-w-0">
          <Skeleton className="h-lh w-40 scale-y-70 text-title" />
          <Skeleton className="h-lh w-56 max-w-full scale-y-70 text-sm" />
        </div>
      </div>
      <RowActionPending />
    </div>
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,24rem)_1fr]">
      <div className="flex min-w-0 flex-col gap-6">
        <Card>
          <CardHeader className="border-b">
            <Skeleton className="h-lh w-20 scale-y-70 text-base leading-snug" />
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-border text-sm">
              {ADMIN_USER_DETAILS.map((detail) => (
                <div className="flex items-center justify-between gap-4 py-2.5" key={detail}>
                  <Skeleton className="h-lh w-28 scale-y-70" />
                  <Skeleton className="h-lh w-20 scale-y-70" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        <UserProfileSectionsPending />
      </div>
      <Card>
        <CardHeader className="border-b">
          <Skeleton className="h-lh w-20 scale-y-70 text-base leading-snug" />
          <Skeleton className="h-lh w-64 max-w-full scale-y-70 text-sm" />
        </CardHeader>
        <CardContent className="px-0">
          <div className="flex items-center gap-3 px-(--card-spacing) py-3">
            <Skeleton className="size-9 shrink-0 rounded-md" />
            <div className="min-w-0">
              <Skeleton className="h-lh w-48 max-w-full scale-y-70 text-sm" />
              <Skeleton className="h-lh w-40 max-w-full scale-y-70 text-spec" />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  </div>
)

const INVITATION_PENDING_COLUMNS = [
  { cell: <Skeleton className="h-lh w-44 scale-y-70 text-sm" />, id: "email", width: INVITATION_COLUMN_SIZES.email },
  { cell: <Skeleton className="h-lh w-16 scale-y-70 text-sm" />, id: "role", width: INVITATION_COLUMN_SIZES.role },
  { cell: <Skeleton className="h-5.5 w-18 rounded-md" />, id: "status", width: INVITATION_COLUMN_SIZES.status },
  { cell: <Skeleton className="h-lh w-28 scale-y-70 text-sm" />, id: "invitedBy", width: INVITATION_COLUMN_SIZES.invitedBy },
  { cell: <Skeleton className="h-lh w-20 scale-y-70 text-sm" />, id: "sentAt", width: INVITATION_COLUMN_SIZES.date },
  { cell: <Skeleton className="h-lh w-20 scale-y-70 text-sm" />, id: "expiresAt", width: INVITATION_COLUMN_SIZES.date },
] as const

export const AdminUsersInvitationsPending = (): JSX.Element => (
  <div aria-busy="true" className="flex min-h-0 w-full flex-1 flex-col gap-4">
    <div className="flex justify-end">
      <Skeleton className="h-10 w-34 rounded-md" />
    </div>
    <div className="flex flex-col gap-4">
      <div>
        <Skeleton className="h-lh w-44 scale-y-70 text-title" />
        <Skeleton className="mt-0.5 h-lh w-96 max-w-full scale-y-70 text-body-sm" />
      </div>
    </div>
    <DataGridPending actionsWidth={DATA_GRID_ACTIONS_SIZE} columns={INVITATION_PENDING_COLUMNS} isSelectable />
  </div>
)

const AccountPending = (): JSX.Element => (
  <div className="flex flex-col">
    <Skeleton className="h-lh w-28 scale-y-70 text-sm" />
    <Skeleton className="h-lh w-40 scale-y-70 text-spec" />
  </div>
)

const AUDIT_LOG_PENDING_COLUMNS = [
  { cell: <Skeleton className="h-lh w-36 scale-y-70 text-sm" />, id: "createdAt", width: AUDIT_LOG_COLUMN_SIZES.createdAt },
  { cell: <Skeleton className="h-5.5 w-24 rounded-md" />, id: "action", width: AUDIT_LOG_COLUMN_SIZES.action },
  { cell: <AccountPending />, id: "actor", width: AUDIT_LOG_COLUMN_SIZES.account },
  { cell: <AccountPending />, id: "target", width: AUDIT_LOG_COLUMN_SIZES.account },
  { cell: <Skeleton className="h-lh w-32 scale-y-70 text-sm" />, id: "details", width: AUDIT_LOG_COLUMN_SIZES.details },
] as const

export const AdminUsersAuditLogPending = (): JSX.Element => (
  <div aria-busy="true" className="flex min-h-0 w-full flex-1 flex-col gap-4">
    <div>
      <Skeleton className="h-lh w-32 scale-y-70 text-title" />
      <Skeleton className="mt-0.5 h-lh w-96 max-w-full scale-y-70 text-body-sm" />
    </div>
    <DataGridPending columns={AUDIT_LOG_PENDING_COLUMNS} isSelectable />
  </div>
)
