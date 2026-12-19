import type { JSX } from "react"

import { NEWSLETTER_SUBSCRIBER_COLUMN_SIZES } from "~/src/presentation/theme/newsletter-columns"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { NewsletterBadgePending } from "~/src/presentation/components/custom/admin/newsletter/newsletter-badge-pending"
import { NewsletterTextPending } from "~/src/presentation/components/custom/admin/newsletter/newsletter-text-pending"
import { DataGridPending, type DataGridPendingColumn } from "~/src/presentation/components/custom/data-grid/data-grid-pending"

const COLUMNS: readonly DataGridPendingColumn[] = [
  { cell: <Skeleton className="h-lh w-44 scale-y-70 text-sm" />, id: "email", width: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.email },
  { cell: <NewsletterBadgePending />, id: "status", width: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.status },
  { cell: <NewsletterTextPending />, id: "createdAt", width: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.createdAt },
  { cell: <NewsletterTextPending />, id: "subscribedAt", width: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.subscribedAt },
  { cell: <NewsletterTextPending />, id: "locale", width: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.locale },
]

export const AdminNewsletterSubscribersPending = (): JSX.Element => (
  <div aria-busy="true" className="flex min-h-0 w-full flex-1 flex-col">
    <DataGridPending columns={COLUMNS} isSelectable />
  </div>
)
