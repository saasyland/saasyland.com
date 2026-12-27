import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { ROLE_VALUES } from "~/src/integrations/better-auth/auth.access"
import { ACTIONS_COLUMN_ID, DATA_GRID_FILTER, DATA_GRID_PIN } from "~/src/integrations/tanstack-table/table.constants"
import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridColumn } from "~/src/integrations/tanstack-table/table.types"

import { INVITATION_STATUS } from "~/src/modules/invitation/invitation.constants"
import type { Invitation } from "~/src/modules/invitation/invitation.types"

import { InvitationActions } from "~/src/presentation/components/custom/admin/users/invitation-actions"
import { InvitationInviterCell } from "~/src/presentation/components/custom/admin/users/invitation-inviter-cell"
import { InvitationStatusCell } from "~/src/presentation/components/custom/admin/users/invitation-status-cell"
import { UserRoleCell } from "~/src/presentation/components/custom/admin/users/user-role-cell"
import { DataGridDateCell } from "~/src/presentation/components/custom/data-grid/data-grid-date-cell"

import { INVITATION_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/team"

type OpenInvitation = Invitation["open"]

export const INVITATION_GRID_ID = "invitations"

const OPEN_STATUSES = [INVITATION_STATUS.PENDING, INVITATION_STATUS.EXPIRED] as const

const columnHelper = createColumnHelper<DataGridFeatures, OpenInvitation>()

export const useInvitationColumns = (): DataGridColumn<OpenInvitation>[] => {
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
          meta: { filter: { kind: DATA_GRID_FILTER.TEXT }, pinned: DATA_GRID_PIN.START },
          size: INVITATION_COLUMN_SIZES.email,
          sortFn: "text",
        }),
        columnHelper.accessor("role", {
          cell: ({ getValue }) => <UserRoleCell role={getValue()} />,
          header: t("invitations.table.role"),
          meta: {
            export: ({ role }) => t(`filters.role.options.${role}`),

            filter: {
              kind: DATA_GRID_FILTER.MULTI_SELECT,
              options: ROLE_VALUES.map((value) => ({ label: t(`filters.role.options.${value}`), value })),
            },
          },
          size: INVITATION_COLUMN_SIZES.role,
        }),
        columnHelper.accessor("status", {
          cell: ({ getValue }) => <InvitationStatusCell status={getValue()} />,
          header: t("invitations.table.status"),
          meta: {
            export: ({ status }) =>
              status === INVITATION_STATUS.EXPIRED ? t("invitations.status.expired") : t("invitations.status.pending"),

            filter: {
              kind: DATA_GRID_FILTER.MULTI_SELECT,
              options: OPEN_STATUSES.map((value) => ({ label: t(`invitations.status.${value}`), value })),
            },
          },
          size: INVITATION_COLUMN_SIZES.status,
        }),
        columnHelper.accessor("invitedBy", {
          cell: ({ getValue }) => <InvitationInviterCell invitedBy={getValue()} />,
          header: t("invitations.table.invitedBy"),
          meta: { export: ({ invitedBy }) => invitedBy ?? t("invitations.deletedInviter"), filter: { kind: DATA_GRID_FILTER.TEXT } },
          size: INVITATION_COLUMN_SIZES.invitedBy,
        }),
        columnHelper.accessor("sentAt", {
          cell: ({ getValue }) => <DataGridDateCell date={getValue()} />,
          header: t("invitations.table.sentAt"),
          meta: { filter: { kind: DATA_GRID_FILTER.DATE_RANGE } },
          size: INVITATION_COLUMN_SIZES.date,
          sortFn: "datetime",
        }),
        columnHelper.accessor("expiresAt", {
          cell: ({ getValue }) => <DataGridDateCell date={getValue()} />,
          header: t("invitations.table.expiresAt"),
          meta: { filter: { kind: DATA_GRID_FILTER.DATE_RANGE } },
          size: INVITATION_COLUMN_SIZES.date,
          sortFn: "datetime",
        }),
        columnHelper.display({ cell: ({ row }) => <InvitationActions invitation={row.original} />, id: ACTIONS_COLUMN_ID }),
      ]),
    [t],
  )
}
