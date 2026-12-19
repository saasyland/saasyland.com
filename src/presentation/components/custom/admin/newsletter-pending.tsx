import type { JSX } from "react"

import { usePendingRoute } from "~/src/hooks/use-pending-route"

import type { NavigationEntry } from "~/src/data/navigation.constants"

import { Card, CardContent, CardFooter, CardHeader } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { FieldPending } from "~/src/presentation/components/custom/admin/pending-blocks"
import { DATA_GRID_ACTIONS_SIZE, DataGridPending } from "~/src/presentation/components/custom/data-grid-pending"
import { PageHeaderPending } from "~/src/presentation/components/custom/page-header"

import { ROUTES } from "~/src/routes"

export const NEWSLETTER_SUBSCRIBER_COLUMN_SIZES = {
  createdAt: 200,
  email: 280,
  locale: 168,
  source: 136,
  status: 152,
  subscribedAt: 200,
} as const

export const NEWSLETTER_ISSUE_COLUMN_SIZES = {
  createdAt: 200,
  locales: 200,
  recipients: 176,
  sentAt: 200,
  status: 136,
  subject: 320,
} as const

export const NEWSLETTER_TABS = [
  { label: "navigation.newsletter.tabs.subscribers", to: ROUTES.ADMIN.NEWSLETTER.INDEX },
  { label: "navigation.newsletter.tabs.issues", to: ROUTES.ADMIN.NEWSLETTER.ISSUES },
] as const satisfies readonly NavigationEntry[]

const TextPending = (): JSX.Element => <Skeleton className="h-lh w-24 scale-y-70 text-sm" />

const BadgePending = (): JSX.Element => <Skeleton className="h-5.5 w-20 rounded-md" />

const PREVIEW_LINES = ["first", "second", "third"] as const

const SUBSCRIBER_PENDING_COLUMNS = [
  { cell: <Skeleton className="h-lh w-44 scale-y-70 text-sm" />, id: "email", width: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.email },
  { cell: <BadgePending />, id: "status", width: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.status },
  { cell: <TextPending />, id: "createdAt", width: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.createdAt },
  { cell: <TextPending />, id: "subscribedAt", width: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.subscribedAt },
  { cell: <TextPending />, id: "locale", width: NEWSLETTER_SUBSCRIBER_COLUMN_SIZES.locale },
] as const

const ISSUE_PENDING_COLUMNS = [
  { cell: <Skeleton className="h-lh w-56 scale-y-70 text-sm" />, id: "subject", width: NEWSLETTER_ISSUE_COLUMN_SIZES.subject },
  { cell: <BadgePending />, id: "status", width: NEWSLETTER_ISSUE_COLUMN_SIZES.status },
  { cell: <TextPending />, id: "sentCount", width: NEWSLETTER_ISSUE_COLUMN_SIZES.recipients },
  { cell: <TextPending />, id: "locales", width: NEWSLETTER_ISSUE_COLUMN_SIZES.locales },
  { cell: <TextPending />, id: "createdAt", width: NEWSLETTER_ISSUE_COLUMN_SIZES.createdAt },
  { cell: <TextPending />, id: "sentAt", width: NEWSLETTER_ISSUE_COLUMN_SIZES.sentAt },
] as const

export const AdminNewsletterPending = (): JSX.Element => {
  const Page = usePendingRoute("/admin/newsletter")?.options.pendingComponent

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      <PageHeaderPending actions={1} tabs={NEWSLETTER_TABS.length} />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden pt-8">{Page && <Page />}</div>
    </div>
  )
}

export const AdminNewsletterSubscribersPending = (): JSX.Element => (
  <div aria-busy="true" className="flex min-h-0 w-full flex-1 flex-col">
    <DataGridPending columns={SUBSCRIBER_PENDING_COLUMNS} isSelectable />
  </div>
)

export const AdminNewsletterIssuesPending = (): JSX.Element => (
  <div aria-busy="true" className="flex min-h-0 w-full flex-1 flex-col">
    <DataGridPending actionsWidth={DATA_GRID_ACTIONS_SIZE} columns={ISSUE_PENDING_COLUMNS} />
  </div>
)

export const AdminNewsletterComposePending = (): JSX.Element => (
  <div aria-busy="true" className="flex w-full flex-col space-y-8">
    <PageHeaderPending hasBack />
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <Skeleton className="h-lh w-32 scale-y-70 text-base" />
          <Skeleton className="h-lh w-64 max-w-full scale-y-70 text-sm" />
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <Skeleton className="h-12 w-full rounded-lg" />
          <FieldPending />
          <div className="flex w-full flex-col gap-2">
            <Skeleton className="h-lh w-28 scale-y-70 text-sm leading-snug" />
            <Skeleton className="h-80 w-full rounded-md" />
          </div>
        </CardContent>
        <CardFooter className="justify-between">
          <Skeleton className="h-lh w-48 scale-y-70 text-body-sm" />
          <Skeleton className="h-9 w-28 rounded-md" />
        </CardFooter>
      </Card>
      <Card>
        <CardHeader className="border-b">
          <Skeleton className="h-lh w-24 scale-y-70 text-base" />
          <Skeleton className="h-lh w-56 max-w-full scale-y-70 text-sm" />
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Skeleton className="h-lh w-64 max-w-full scale-y-70 text-title" />
          {PREVIEW_LINES.map((line) => (
            <Skeleton className="h-lh w-full scale-y-70 text-body-sm" key={line} />
          ))}
        </CardContent>
      </Card>
    </div>
  </div>
)
