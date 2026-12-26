import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { DATA_GRID_FILTER, DATA_GRID_PIN } from "~/src/integrations/tanstack-table/table.constants"
import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridColumn } from "~/src/integrations/tanstack-table/table.types"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { NEWSLETTER_SOURCES, NEWSLETTER_STATUSES } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"

import { NewsletterSubscriberLocaleCell } from "~/src/presentation/components/custom/admin/newsletter/newsletter-subscriber-locale-cell"
import { NewsletterSubscriberSourceCell } from "~/src/presentation/components/custom/admin/newsletter/newsletter-subscriber-source-cell"
import { NewsletterSubscriberStatusCell } from "~/src/presentation/components/custom/admin/newsletter/newsletter-subscriber-status-cell"
import { DataGridDateCell } from "~/src/presentation/components/custom/data-grid/data-grid-date-cell"

import { NEWSLETTER_SUBSCRIBER_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/newsletter"

type SubscriberRow = NewsletterSubscriber["listRow"]

export const NEWSLETTER_SUBSCRIBER_GRID_ID = "newsletter-subscribers"

const columnHelper = createColumnHelper<DataGridFeatures, SubscriberRow>()

export const useNewsletterSubscriberColumns = (): DataGridColumn<SubscriberRow>[] => {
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
          meta: { pinned: DATA_GRID_PIN.START },
          size: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.email,
        }),
        columnHelper.accessor("status", {
          cell: ({ getValue }) => <NewsletterSubscriberStatusCell status={getValue()} />,
          header: t("pages.admin.newsletter.subscribers.table.status"),
          meta: {
            export: ({ status }) => t(`pages.admin.newsletter.subscribers.status.${status}`),

            filter: {
              kind: DATA_GRID_FILTER.MULTI_SELECT,
              options: NEWSLETTER_STATUSES.map((value) => ({ label: t(`pages.admin.newsletter.subscribers.status.${value}`), value })),
            },
          },
          size: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.status,
        }),
        columnHelper.accessor("createdAt", {
          cell: ({ getValue }) => <DataGridDateCell date={getValue()} />,
          header: t("pages.admin.newsletter.subscribers.table.createdAt"),
          meta: { filter: { kind: DATA_GRID_FILTER.DATE_RANGE } },
          size: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.createdAt,
        }),
        columnHelper.accessor("subscribedAt", {
          cell: ({ getValue }) => <DataGridDateCell date={getValue()} fallback={t("pages.admin.newsletter.subscribers.notConfirmed")} />,
          header: t("pages.admin.newsletter.subscribers.table.subscribedAt"),
          meta: { filter: { kind: DATA_GRID_FILTER.DATE_RANGE } },
          size: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.subscribedAt,
        }),
        columnHelper.accessor("locale", {
          cell: ({ getValue }) => <NewsletterSubscriberLocaleCell locale={getValue()} />,
          header: t("pages.admin.newsletter.subscribers.table.locale"),
          meta: {
            filter: {
              kind: DATA_GRID_FILTER.MULTI_SELECT,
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
              kind: DATA_GRID_FILTER.MULTI_SELECT,
              options: NEWSLETTER_SOURCES.map((value) => ({ label: t(`pages.admin.newsletter.subscribers.source.${value}`), value })),
            },
            hidden: true,
          },
          size: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.source,
        }),
      ]),
    [t],
  )
}
