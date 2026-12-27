import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { ACTIONS_COLUMN_ID, DATA_GRID_ALIGN, DATA_GRID_FILTER, DATA_GRID_PIN } from "~/src/integrations/tanstack-table/table.constants"
import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridColumn } from "~/src/integrations/tanstack-table/table.types"

import { NEWSLETTER_ISSUE_STATUSES } from "~/src/modules/newsletter-issue/newsletter-issue.constants"
import type { NewsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.types"

import { NewsletterIssueActions } from "~/src/presentation/components/custom/admin/newsletter/newsletter-issue-actions"
import { NewsletterIssueLocalesCell } from "~/src/presentation/components/custom/admin/newsletter/newsletter-issue-locales-cell"
import { NewsletterIssueRecipientsCell } from "~/src/presentation/components/custom/admin/newsletter/newsletter-issue-recipients-cell"
import { NewsletterIssueStatusCell } from "~/src/presentation/components/custom/admin/newsletter/newsletter-issue-status-cell"
import { DataGridDateCell } from "~/src/presentation/components/custom/data-grid/data-grid-date-cell"

import { NEWSLETTER_ISSUE_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/newsletter"

type IssueRow = NewsletterIssue["listRow"]

export const NEWSLETTER_ISSUE_GRID_ID = "newsletter-issues"

const columnHelper = createColumnHelper<DataGridFeatures, IssueRow>()

export const useNewsletterIssueColumns = (): DataGridColumn<IssueRow>[] => {
  const t = useTranslations("pages.admin.newsletter.issues")

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("subject", {
          cell: ({ getValue }) => (
            <span className="block truncate font-medium text-foreground" title={getValue()}>
              {getValue()}
            </span>
          ),

          enableSorting: false,
          header: t("table.subject"),
          meta: { pinned: DATA_GRID_PIN.START },
          size: NEWSLETTER_ISSUE_COLUMN_SIZES.subject,
        }),
        columnHelper.accessor("status", {
          cell: ({ getValue }) => <NewsletterIssueStatusCell status={getValue()} />,
          header: t("table.status"),
          meta: {
            export: ({ status }) => t(`status.${status}`),

            filter: {
              kind: DATA_GRID_FILTER.MULTI_SELECT,
              options: NEWSLETTER_ISSUE_STATUSES.map((value) => ({ label: t(`status.${value}`), value })),
            },
          },
          size: NEWSLETTER_ISSUE_COLUMN_SIZES.status,
        }),
        columnHelper.accessor("sentCount", {
          cell: ({ row }) => (
            <NewsletterIssueRecipientsCell recipientCount={row.original.recipientCount} sentCount={row.original.sentCount} />
          ),

          header: t("table.recipients"),
          meta: { align: DATA_GRID_ALIGN.END },
          size: NEWSLETTER_ISSUE_COLUMN_SIZES.recipients,
        }),
        columnHelper.accessor("locales", {
          cell: ({ getValue }) => <NewsletterIssueLocalesCell locales={getValue()} />,
          enableSorting: false,
          header: t("table.locales"),
          meta: { export: ({ locales }) => locales.join(" ") },
          size: NEWSLETTER_ISSUE_COLUMN_SIZES.locales,
        }),
        columnHelper.accessor("createdAt", {
          cell: ({ getValue }) => <DataGridDateCell date={getValue()} />,
          header: t("table.createdAt"),
          meta: { filter: { kind: DATA_GRID_FILTER.DATE_RANGE } },
          size: NEWSLETTER_ISSUE_COLUMN_SIZES.createdAt,
        }),
        columnHelper.accessor("sentAt", {
          cell: ({ getValue }) => <DataGridDateCell date={getValue()} fallback={t("notSent")} />,
          header: t("table.sentAt"),
          size: NEWSLETTER_ISSUE_COLUMN_SIZES.sentAt,
        }),
        columnHelper.display({ cell: ({ row }) => <NewsletterIssueActions issue={row.original} />, id: ACTIONS_COLUMN_ID }),
      ]),
    [t],
  )
}
