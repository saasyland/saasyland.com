import { type JSX, useCallback, useMemo } from "react"

import { Link } from "@tanstack/react-router"
import { type CellContext, createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { isRole } from "~/src/integrations/better-auth/auth.roles"
import { DATA_GRID_FILTER, DATA_GRID_PIN, type DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"

import {
  AUDIT_LOG_ACTION,
  AUDIT_LOG_ACTIONS,
  AUDIT_LOG_ACTION_TARGETS,
  AUDIT_LOG_TARGET,
  type AuditLogAction,
  type AuditLogTarget,
} from "~/src/modules/audit-log/audit-log.constants"
import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"

import { Badge, type BadgeVariant } from "~/src/presentation/components/shadcn/badge"

import { AUDIT_LOG_COLUMN_SIZES } from "~/src/presentation/components/custom/admin/auth-pending"
import type { DataGridColumn } from "~/src/presentation/components/custom/data-grid"

export const AUDIT_LOG_ACTION_BADGES: Record<AuditLogAction, BadgeVariant> = {
  [AUDIT_LOG_ACTION.ASSIGN_LICENSE]: "accent",
  [AUDIT_LOG_ACTION.BAN]: "destructive",
  [AUDIT_LOG_ACTION.DELETE]: "destructive",
  [AUDIT_LOG_ACTION.IMPERSONATE]: "warning",
  [AUDIT_LOG_ACTION.REFUND]: "warning",
  [AUDIT_LOG_ACTION.REPLACE_LICENSE_KEY]: "warning",
  [AUDIT_LOG_ACTION.RESEND_PURCHASE_CONFIRMATION]: "neutral",
  [AUDIT_LOG_ACTION.REVOKE_LICENSE]: "destructive",
  [AUDIT_LOG_ACTION.SEND_NEWSLETTER]: "neutral",
  [AUDIT_LOG_ACTION.SET_ROLE]: "neutral",
  [AUDIT_LOG_ACTION.STOP_IMPERSONATING]: "neutral",
  [AUDIT_LOG_ACTION.UNBAN]: "accent",
}

type AuditLogRow = AuditLog["listRow"]

interface AuditAccountProps {
  readonly account: AuditLogRow["actor"]
  readonly id: string
}

export const AUDIT_LOG_GRID_ID = "audit-log"

const LINK_CLASSES =
  "truncate rounded-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

const TimeCell = ({ getValue }: CellContext<DataGridFeatures, AuditLogRow, Date>): JSX.Element => {
  const t = useTranslations("auth.dates")

  const value = getValue()

  return (
    <time className="text-sm text-foreground" dateTime={value.toISOString()}>
      {t("dateTime", { value })}
    </time>
  )
}

const ActionCell = ({ getValue }: CellContext<DataGridFeatures, AuditLogRow, AuditLogRow["action"]>): JSX.Element => {
  const t = useTranslations("pages.admin.users.audit-log.actions")

  return <Badge variant={AUDIT_LOG_ACTION_BADGES[getValue()]}>{t(getValue())}</Badge>
}

const AuditAccount = ({ account, id }: AuditAccountProps): JSX.Element => {
  const t = useTranslations("pages.admin.users.audit-log.table")

  if (account === undefined) {
    return (
      <div className="flex max-w-64 min-w-0 flex-col">
        <span className="text-sm text-muted-foreground">{t("deletedAccount")}</span>
        <span className="truncate font-mono text-spec text-muted-foreground">{id}</span>
      </div>
    )
  }

  return (
    <div className="flex max-w-64 min-w-0 flex-col">
      <Link className={LINK_CLASSES} params={{ userId: id }} to="/admin/users/$userId">
        {account.name}
      </Link>
      <span className="truncate text-spec text-muted-foreground">{account.email}</span>
    </div>
  )
}

const ActorCell = ({ row }: CellContext<DataGridFeatures, AuditLogRow, string>): JSX.Element => (
  <AuditAccount account={row.original.actor} id={row.original.actorId} />
)

const AuditItem = ({
  id,
  kind,
}: {
  readonly id: string
  readonly kind: Exclude<AuditLogTarget, typeof AUDIT_LOG_TARGET.ACCOUNT>
}): JSX.Element => {
  const t = useTranslations("pages.admin.users.audit-log.table.targets")

  return (
    <div className="flex max-w-64 min-w-0 flex-col">
      <span className="text-sm font-medium text-foreground">{t(kind)}</span>
      <span className="truncate font-mono text-spec text-muted-foreground">{id}</span>
    </div>
  )
}

const TargetCell = ({ row }: CellContext<DataGridFeatures, AuditLogRow, string>): JSX.Element => {
  const kind = AUDIT_LOG_ACTION_TARGETS[row.original.action]

  if (kind === AUDIT_LOG_TARGET.ACCOUNT) {
    return <AuditAccount account={row.original.target} id={row.original.targetId} />
  }

  return <AuditItem id={row.original.targetId} kind={kind} />
}

const useDetailsText = (): ((row: AuditLogRow) => readonly string[]) => {
  const t = useTranslations("pages.admin.users")

  return useCallback(
    ({ action, banExpiresAt, banReason, role }: AuditLogRow): readonly string[] => {
      if (action === AUDIT_LOG_ACTION.BAN) {
        const reason = banReason ?? t("audit-log.details.noReason")

        if (banExpiresAt === null) {
          return [reason, t("audit-log.details.permanent")]
        }

        return [reason, t("audit-log.details.until", { value: banExpiresAt })]
      }

      if (role === null) {
        return []
      }

      return [t("audit-log.details.role", { role: isRole(role) ? t(`filters.role.options.${role}`) : role })]
    },
    [t],
  )
}

const DetailsCell = ({ row }: CellContext<DataGridFeatures, AuditLogRow, AuditLogRow["action"]>): JSX.Element => {
  const t = useTranslations("pages.admin.users.audit-log.table")
  const detailsText = useDetailsText()

  const [summary, note] = detailsText(row.original)

  if (summary === undefined) {
    return <span className="text-sm text-muted-foreground">{t("none")}</span>
  }

  return (
    <div className="flex max-w-64 min-w-0 flex-col text-sm">
      <span className="truncate text-foreground" title={summary}>
        {summary}
      </span>
      {note !== undefined && <span className="truncate text-spec text-muted-foreground">{note}</span>}
    </div>
  )
}

const CountryCell = ({ getValue }: CellContext<DataGridFeatures, AuditLogRow, AuditLogRow["country"]>): JSX.Element => {
  const t = useTranslations()

  const country = getValue()

  if (country === null) {
    return <span className="text-sm text-muted-foreground">{t("pages.admin.users.audit-log.table.noCountry")}</span>
  }

  return <span className="text-sm text-foreground">{t(`countries.${country}`)}</span>
}

const columnHelper = createColumnHelper<DataGridFeatures, AuditLogRow>()

const exportedAccount = ({ account, id }: AuditAccountProps): string => (account === undefined ? id : `${account.name} <${account.email}>`)

export const useAuditLogColumns = (): DataGridColumn<AuditLogRow>[] => {
  const t = useTranslations("pages.admin.users.audit-log")
  const detailsText = useDetailsText()

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("createdAt", {
          cell: TimeCell,
          header: t("table.headers.createdAt"),
          meta: { filter: { kind: DATA_GRID_FILTER.DATE_RANGE }, pinned: DATA_GRID_PIN.START },
          size: AUDIT_LOG_COLUMN_SIZES.createdAt,
        }),
        columnHelper.accessor("action", {
          cell: ActionCell,
          header: t("table.headers.action"),
          meta: {
            export: ({ action }) => t(`actions.${action}`),

            filter: {
              kind: DATA_GRID_FILTER.MULTI_SELECT,
              options: AUDIT_LOG_ACTIONS.map((value) => ({ label: t(`actions.${value}`), value })),
            },
          },
          size: AUDIT_LOG_COLUMN_SIZES.action,
        }),
        columnHelper.accessor("actorId", {
          cell: ActorCell,
          enableSorting: false,
          header: t("table.headers.actor"),
          id: "actor",
          meta: {
            export: ({ actor, actorId }) => exportedAccount({ account: actor, id: actorId }),
            filter: { kind: DATA_GRID_FILTER.TEXT },
          },
          size: AUDIT_LOG_COLUMN_SIZES.account,
        }),
        columnHelper.accessor("targetId", {
          cell: TargetCell,
          enableSorting: false,
          header: t("table.headers.target"),
          id: "target",
          meta: {
            export: ({ target, targetId }) => exportedAccount({ account: target, id: targetId }),
            filter: { kind: DATA_GRID_FILTER.TEXT },
          },
          size: AUDIT_LOG_COLUMN_SIZES.account,
        }),
        columnHelper.accessor("action", {
          cell: DetailsCell,
          enableSorting: false,
          header: t("table.headers.details"),
          id: "details",
          meta: { export: (row) => detailsText(row).join(" · ") },
          size: AUDIT_LOG_COLUMN_SIZES.details,
        }),
        columnHelper.accessor("country", {
          cell: CountryCell,
          enableSorting: false,
          header: t("table.headers.country"),
          meta: { export: ({ country }) => country ?? "", hidden: true },
          size: AUDIT_LOG_COLUMN_SIZES.country,
        }),
      ]),
    [detailsText, t],
  )
}
