import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { ROLE_VALUES, isRole } from "~/src/integrations/better-auth/auth.access"
import { ACTIONS_COLUMN_ID, DATA_GRID_FILTER, DATA_GRID_PIN } from "~/src/integrations/tanstack-table/table.constants"
import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridColumn } from "~/src/integrations/tanstack-table/table.types"

import { FLAG_FILTERS } from "~/src/modules/_core/constants/pagination"
import { TIMEZONE_CODES, USER_STATUSES } from "~/src/modules/user/user.constants"
import type { User } from "~/src/modules/user/user.types"
import { getUserStatus } from "~/src/modules/user/user.utils"

import { accountText } from "~/src/lib/admin/account-text"

import { UserActions } from "~/src/presentation/components/custom/admin/users/user-actions"
import { UserBooleanCell } from "~/src/presentation/components/custom/admin/users/user-boolean-cell"
import { UserCell } from "~/src/presentation/components/custom/admin/users/user-cell"
import { UserRoleCell } from "~/src/presentation/components/custom/admin/users/user-role-cell"
import { UserStatusBadge } from "~/src/presentation/components/custom/admin/users/user-status-badge"
import { DataGridDateTimeCell } from "~/src/presentation/components/custom/data-grid/data-grid-date-time-cell"

import { USER_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/users"

type AdminUser = User["select"]

export const USER_GRID_ID = "users"

const columnHelper = createColumnHelper<DataGridFeatures, AdminUser>()

export const useUserColumns = (): DataGridColumn<AdminUser>[] => {
  const t = useTranslations()

  return useMemo(() => {
    const flag = (value: boolean): string => (value ? t("pages.admin.users.table.booleans.yes") : t("pages.admin.users.table.booleans.no"))
    const flagOptions = FLAG_FILTERS.map((value) => ({ label: t(`pages.admin.users.table.booleans.${value}`), value }))

    return columnHelper.columns([
      columnHelper.accessor("name", {
        cell: ({ row }) => (
          <UserCell
            banned={row.original.banned}
            email={row.original.email}
            id={row.original.id}
            image={row.original.image}
            name={row.original.name}
          />
        ),

        header: t("pages.admin.users.table.headers.user"),
        id: "user",
        meta: { export: accountText, filter: { kind: DATA_GRID_FILTER.TEXT }, pinned: DATA_GRID_PIN.START },
        size: USER_COLUMN_SIZES.user,
      }),
      columnHelper.accessor("role", {
        cell: ({ getValue }) => <UserRoleCell role={getValue()} />,
        header: t("pages.admin.users.table.headers.role"),
        meta: {
          export: ({ role }) => (isRole(role) ? t(`pages.admin.users.filters.role.options.${role}`) : role),

          filter: {
            kind: DATA_GRID_FILTER.MULTI_SELECT,
            options: ROLE_VALUES.map((value) => ({ label: t(`pages.admin.users.filters.role.options.${value}`), value })),
          },
        },
        size: USER_COLUMN_SIZES.role,
      }),
      columnHelper.accessor((row) => getUserStatus(row), {
        cell: ({ getValue }) => <UserStatusBadge status={getValue()} />,
        header: t("pages.admin.users.table.headers.status"),
        id: "status",
        meta: {
          export: (row) => t(`components.custom.user-status-badge.${getUserStatus(row)}`),

          filter: {
            kind: DATA_GRID_FILTER.MULTI_SELECT,
            options: USER_STATUSES.map((value) => ({ label: t(`components.custom.user-status-badge.${value}`), value })),
          },
        },
        size: USER_COLUMN_SIZES.status,
      }),
      columnHelper.accessor("emailVerified", {
        cell: ({ getValue }) => <UserBooleanCell value={getValue()} />,
        header: t("pages.admin.users.table.headers.emailVerified"),
        meta: { export: ({ emailVerified }) => flag(emailVerified), filter: { kind: DATA_GRID_FILTER.SELECT, options: flagOptions } },
        size: USER_COLUMN_SIZES.emailVerified,
      }),
      columnHelper.accessor("twoFactorEnabled", {
        cell: ({ getValue }) => <UserBooleanCell value={getValue()} />,
        header: t("pages.admin.users.table.headers.twoFactorEnabled"),
        meta: {
          export: ({ twoFactorEnabled }) => flag(twoFactorEnabled),
          filter: { kind: DATA_GRID_FILTER.SELECT, options: flagOptions },
          hidden: true,
        },
        size: USER_COLUMN_SIZES.twoFactorEnabled,
      }),
      columnHelper.accessor("timezone", {
        cell: ({ getValue }) => <span className="text-sm text-muted-foreground">{getValue()}</span>,
        header: t("pages.admin.users.table.headers.timezone"),
        meta: {
          filter: { kind: DATA_GRID_FILTER.MULTI_SELECT, options: TIMEZONE_CODES.map((value) => ({ label: value, value })) },
          hidden: true,
        },
        size: USER_COLUMN_SIZES.timezone,
      }),
      columnHelper.accessor("createdAt", {
        cell: ({ getValue }) => <DataGridDateTimeCell date={getValue()} />,
        header: t("pages.admin.users.table.headers.createdAt"),
        meta: { filter: { kind: DATA_GRID_FILTER.DATE_RANGE } },
        size: USER_COLUMN_SIZES.createdAt,
      }),
      columnHelper.accessor("updatedAt", {
        cell: ({ getValue }) => <DataGridDateTimeCell date={getValue()} />,
        header: t("pages.admin.users.table.headers.updatedAt"),
        meta: { filter: { kind: DATA_GRID_FILTER.DATE_RANGE }, hidden: true },
        size: USER_COLUMN_SIZES.updatedAt,
      }),
      columnHelper.display({ cell: ({ row }) => <UserActions user={row.original} />, id: ACTIONS_COLUMN_ID }),
    ])
  }, [t])
}
