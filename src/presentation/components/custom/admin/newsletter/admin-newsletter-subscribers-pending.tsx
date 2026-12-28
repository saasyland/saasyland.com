import type { JSX } from "react"

import type { PendingGrid } from "~/src/modules/_core/types/pending-grid"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { NewsletterBadgePending } from "~/src/presentation/components/custom/admin/newsletter/newsletter-badge-pending"
import { DataGridPending } from "~/src/presentation/components/custom/data-grid/data-grid-pending"
import { DataGridTextPending } from "~/src/presentation/components/custom/data-grid/data-grid-text-pending"

import { NEWSLETTER_SUBSCRIBER_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/newsletter"

const COLUMNS: readonly PendingGrid["column"][] = [
  { cell: <Skeleton className="h-lh w-44 scale-y-70 text-sm" />, id: "email", width: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.email },
  { cell: <NewsletterBadgePending />, id: "status", width: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.status },
  { cell: <DataGridTextPending />, id: "createdAt", width: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.createdAt },
  { cell: <DataGridTextPending />, id: "subscribedAt", width: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.subscribedAt },
  { cell: <DataGridTextPending />, id: "locale", width: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.locale },
]

export const AdminNewsletterSubscribersPending = (): JSX.Element => (
  <div aria-busy="true" className="flex min-h-0 w-full flex-1 flex-col">
    <DataGridPending columns={COLUMNS} isSelectable />
  </div>
)
