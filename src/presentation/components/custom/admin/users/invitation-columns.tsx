import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import type { Invitation } from "~/src/modules/invitation/invitation.types"

import { InvitationActions } from "~/src/presentation/components/custom/admin/users/invitation-actions"
import { InvitationInviterCell } from "~/src/presentation/components/custom/admin/users/invitation-inviter-cell"
import { InvitationStatusCell } from "~/src/presentation/components/custom/admin/users/invitation-status-cell"
import { UserRoleCell } from "~/src/presentation/components/custom/admin/users/user-role-cell"
import { DataGridDateCell } from "~/src/presentation/components/custom/data-grid/data-grid-date-cell"

import { INVITATION_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/team"

export const INVITATION_GRID_ID = "invitations"

const OPEN_STATUSES = [INVITATION.STATUS.PENDING, INVITATION.STATUS.EXPIRED] as const

const columnHelper = createColumnHelper<Table["features"], Invitation["open"]>()

export const useInvitationColumns = (): Table<Invitation["open"]>["columnDef"][] => {
  const t = useTranslations("pages.admin.users")

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("email", {
          cell: ({ getValue }) => (
            <span className="block truncate font-medium text-foreground" title={getValue()}>
              {getValue()}
            </span>
          ),

          header: t("invitations.table.email"),
          meta: { filter: { kind: TABLE.FILTER.TEXT }, pinned: TABLE.PIN.START },
          size: INVITATION_COLUMN_SIZES.email,
          sortFn: "text",
        }),
        columnHelper.accessor("role", {
          cell: ({ getValue }) => <UserRoleCell role={getValue()} />,
          header: t("invitations.table.role"),
          meta: {
            export: ({ role }) => t(`filters.role.options.${role}`),

            filter: {
              kind: TABLE.FILTER.MULTI_SELECT,
              options: AUTH.ROLES.map((value) => ({ label: t(`filters.role.options.${value}`), value })),
            },
          },
          size: INVITATION_COLUMN_SIZES.role,
        }),
        columnHelper.accessor("status", {
          cell: ({ getValue }) => <InvitationStatusCell status={getValue()} />,
          header: t("invitations.table.status"),
          meta: {
            export: ({ status }) =>
              status === INVITATION.STATUS.EXPIRED ? t("invitations.status.expired") : t("invitations.status.pending"),

            filter: {
              kind: TABLE.FILTER.MULTI_SELECT,
              options: OPEN_STATUSES.map((value) => ({ label: t(`invitations.status.${value}`), value })),
            },
          },
          size: INVITATION_COLUMN_SIZES.status,
        }),
        columnHelper.accessor("invitedBy", {
          cell: ({ getValue }) => <InvitationInviterCell invitedBy={getValue()} />,
          header: t("invitations.table.invitedBy"),
          meta: { export: ({ invitedBy }) => invitedBy ?? t("invitations.deletedInviter"), filter: { kind: TABLE.FILTER.TEXT } },
          size: INVITATION_COLUMN_SIZES.invitedBy,
        }),
        columnHelper.accessor("sentAt", {
          cell: ({ getValue }) => <DataGridDateCell date={getValue()} />,
          header: t("invitations.table.sentAt"),
          meta: { filter: { kind: TABLE.FILTER.DATE_RANGE } },
          size: INVITATION_COLUMN_SIZES.date,
          sortFn: "datetime",
        }),
        columnHelper.accessor("expiresAt", {
          cell: ({ getValue }) => <DataGridDateCell date={getValue()} />,
          header: t("invitations.table.expiresAt"),
          meta: { filter: { kind: TABLE.FILTER.DATE_RANGE } },
          size: INVITATION_COLUMN_SIZES.date,
          sortFn: "datetime",
        }),
        columnHelper.display({ cell: ({ row }) => <InvitationActions invitation={row.original} />, id: TABLE.ACTIONS_COLUMN_ID }),
      ]),
    [t],
  )
}
