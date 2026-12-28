import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { Table } from "~/src/integrations/tanstack-table/table.types"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"

import { NewsletterSubscriberLocaleCell } from "~/src/presentation/components/custom/admin/newsletter/newsletter-subscriber-locale-cell"
import { NewsletterSubscriberSourceCell } from "~/src/presentation/components/custom/admin/newsletter/newsletter-subscriber-source-cell"
import { NewsletterSubscriberStatusCell } from "~/src/presentation/components/custom/admin/newsletter/newsletter-subscriber-status-cell"
import { DataGridDateCell } from "~/src/presentation/components/custom/data-grid/data-grid-date-cell"

import { NEWSLETTER_SUBSCRIBER_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/newsletter"

export const NEWSLETTER_SUBSCRIBER_GRID_ID = "newsletter-subscribers"

const columnHelper = createColumnHelper<Table["features"], NewsletterSubscriber["listRow"]>()

export const useNewsletterSubscriberColumns = (): Table<NewsletterSubscriber["listRow"]>["columnDef"][] => {
  const t = useTranslations()

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("email", {
          cell: ({ getValue }) => (
            <span className="block truncate font-medium text-foreground" title={getValue()}>
              {getValue()}
            </span>
          ),

          header: t("pages.admin.newsletter.subscribers.table.email"),
          meta: { pinned: TABLE.PIN.START },
          size: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.email,
        }),
        columnHelper.accessor("status", {
          cell: ({ getValue }) => <NewsletterSubscriberStatusCell status={getValue()} />,
          header: t("pages.admin.newsletter.subscribers.table.status"),
          meta: {
            export: ({ status }) => t(`pages.admin.newsletter.subscribers.status.${status}`),

            filter: {
              kind: TABLE.FILTER.MULTI_SELECT,
              options: NEWSLETTER_SUBSCRIBER.STATUSES.map((value) => ({
                label: t(`pages.admin.newsletter.subscribers.status.${value}`),
                value,
              })),
            },
          },
          size: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.status,
        }),
        columnHelper.accessor("createdAt", {
          cell: ({ getValue }) => <DataGridDateCell date={getValue()} />,
          header: t("pages.admin.newsletter.subscribers.table.createdAt"),
          meta: { filter: { kind: TABLE.FILTER.DATE_RANGE } },
          size: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.createdAt,
        }),
        columnHelper.accessor("subscribedAt", {
          cell: ({ getValue }) => <DataGridDateCell date={getValue()} fallback={t("pages.admin.newsletter.subscribers.notConfirmed")} />,
          header: t("pages.admin.newsletter.subscribers.table.subscribedAt"),
          meta: { filter: { kind: TABLE.FILTER.DATE_RANGE } },
          size: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.subscribedAt,
        }),
        columnHelper.accessor("locale", {
          cell: ({ getValue }) => <NewsletterSubscriberLocaleCell locale={getValue()} />,
          header: t("pages.admin.newsletter.subscribers.table.locale"),
          meta: {
            filter: {
              kind: TABLE.FILTER.MULTI_SELECT,
              options: I18N.SUPPORTED_LOCALES.map((value) => ({ label: t(`locales.${value}`), value })),
            },
          },
          size: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.locale,
        }),
        columnHelper.accessor("source", {
          cell: ({ getValue }) => <NewsletterSubscriberSourceCell source={getValue()} />,
          enableSorting: false,
          header: t("pages.admin.newsletter.subscribers.table.source"),
          meta: {
            export: ({ source }) => t(`pages.admin.newsletter.subscribers.source.${source}`),

            filter: {
              kind: TABLE.FILTER.MULTI_SELECT,
              options: NEWSLETTER_SUBSCRIBER.SOURCES.map((value) => ({
                label: t(`pages.admin.newsletter.subscribers.source.${value}`),
                value,
              })),
            },
            hidden: true,
          },
          size: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.source,
        }),
      ]),
    [t],
  )
}
