import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { DATA_GRID_ALIGN, DATA_GRID_FILTER, DATA_GRID_PIN, type DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"

import { NEWSLETTER_ISSUE_STATUSES } from "~/src/modules/newsletter-issue/newsletter-issue.constants"
import type { NewsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.types"

import { NEWSLETTER_ISSUE_COLUMN_SIZES } from "~/src/presentation/theme/newsletter-columns"

import { NewsletterIssueDateCell } from "~/src/presentation/components/custom/admin/newsletter/newsletter-issue-date-cell"
import { NewsletterIssueLocalesCell } from "~/src/presentation/components/custom/admin/newsletter/newsletter-issue-locales-cell"
import { NewsletterIssueRecipientsCell } from "~/src/presentation/components/custom/admin/newsletter/newsletter-issue-recipients-cell"
import { NewsletterIssueStatusCell } from "~/src/presentation/components/custom/admin/newsletter/newsletter-issue-status-cell"
import { NewsletterIssueSubjectCell } from "~/src/presentation/components/custom/admin/newsletter/newsletter-issue-subject-cell"
import type { DataGridColumn } from "~/src/presentation/components/custom/data-grid"

type IssueRow = NewsletterIssue["listRow"]

export const NEWSLETTER_ISSUE_GRID_ID = "newsletter-issues"

const columnHelper = createColumnHelper<DataGridFeatures, IssueRow>()

export const useNewsletterIssueColumns = (): DataGridColumn<IssueRow>[] => {
  const t = useTranslations("pages.admin.newsletter.issues")

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("subject", {
          cell: ({ getValue }) => <NewsletterIssueSubjectCell subject={getValue()} />,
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
          cell: ({ getValue }) => <NewsletterIssueDateCell date={getValue()} />,
          header: t("table.createdAt"),
          meta: { filter: { kind: DATA_GRID_FILTER.DATE_RANGE } },
          size: NEWSLETTER_ISSUE_COLUMN_SIZES.createdAt,
        }),
        columnHelper.accessor("sentAt", {
          cell: ({ getValue }) => <NewsletterIssueDateCell date={getValue()} />,
          header: t("table.sentAt"),
          size: NEWSLETTER_ISSUE_COLUMN_SIZES.sentAt,
        }),
      ]),
    [t],
  )
}
