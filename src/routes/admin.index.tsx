import type { JSX } from "react"

import { noop } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { type Permission, hasPermission } from "~/src/integrations/better-auth/auth.access"
import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { getUsersPageQuery } from "~/src/modules/user/use-cases/get-users"
import { userZodSchemas } from "~/src/modules/user/user.zod"

import { usePermits } from "~/src/hooks/use-permissions"

import { ADMIN_DASHBOARD_PREVIEW_PAGINATION } from "~/src/data/admin"

import { pageHead } from "~/src/lib/seo"

import { LinkButton } from "~/src/presentation/components/shadcn/button"

import { AdminPageHeader } from "~/src/presentation/components/custom/admin/admin-page-header"
import { AdminDashboardPending } from "~/src/presentation/components/custom/admin/auth-pending"
import { DashboardActions } from "~/src/presentation/components/custom/admin/dashboard/actions"
import { DashboardPanels } from "~/src/presentation/components/custom/admin/dashboard/panels"
import { DASHBOARD_PANELS, DASHBOARD_USERS_PERMISSION } from "~/src/presentation/components/custom/admin/dashboard/panels-pending"
import { DASHBOARD_STATS, DashboardStats } from "~/src/presentation/components/custom/admin/dashboard/stats"
import { TimeSeriesBars } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"
import { DASHBOARD_USER_GRID_ID, useDashboardUserColumns } from "~/src/presentation/components/custom/admin/dashboard/user-columns"
import { DataGrid } from "~/src/presentation/components/custom/data-grid"

import { ROUTES } from "~/src/routes"

const DashboardUsers = (): JSX.Element => {
  const t = useTranslations("pages.admin.dashboard")
  const columns = useDashboardUserColumns()

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="text-title text-foreground">{t("users.title")}</h2>
        <p className="mt-0.5 text-body-sm text-muted-foreground">{t("users.description")}</p>
      </div>

      <DataGrid
        columns={columns}
        defaultPageSize={ADMIN_DASHBOARD_PREVIEW_PAGINATION.pageSize}
        id={DASHBOARD_USER_GRID_ID}
        label={t("users.title")}
        query={(request) => getUsersPageQuery(userZodSchemas.getUsers.parse(request))}
        search={t("users.search")}
        selectable
      />

      <div className="flex justify-end">
        <LinkButton className="h-7 px-2.5" size="sm" to={ROUTES.ADMIN.USERS.INDEX} variant="outline">
          {t("users.table.pagination.viewAll")}
        </LinkButton>
      </div>
    </section>
  )
}

const DashboardPage = (): JSX.Element => {
  const t = useTranslations("pages.admin.dashboard")
  const permits = usePermits()

  return (
    <div className="flex w-full animate-in flex-col space-y-8 pb-8 duration-500 fade-in-50">
      <AdminPageHeader actions={<DashboardActions />} description={t("metadata.description")} title={t("metadata.title")} />

      <DashboardStats />

      <DashboardPanels />

      {permits(DASHBOARD_USERS_PERMISSION) && <DashboardUsers />}
    </div>
  )
}

const NAMESPACE = "pages.admin.dashboard"

export const Route = createFileRoute("/admin/")({
  component: DashboardPage,
  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const permits = (permission: Permission): boolean => hasPermission({ permission, role: context.session.user.role })
    for (const { prefetch } of [...DASHBOARD_STATS, ...DASHBOARD_PANELS].filter(({ permission }) => permits(permission))) {
      void prefetch(context.queryClient).catch(noop)
    }
    const users = getUsersPageQuery({ pageSize: ADMIN_DASHBOARD_PREVIEW_PAGINATION.pageSize })
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
      permits(DASHBOARD_USERS_PERMISSION) && context.queryClient.query({ ...users, staleTime: "static" }),
      TimeSeriesBars.preload?.(),
    ])
    return { locale, metadata }
  },
  head: pageHead(ROUTES.ADMIN.INDEX),
  pendingComponent: AdminDashboardPending,
  staticData: { namespaces: [NAMESPACE] },
})
