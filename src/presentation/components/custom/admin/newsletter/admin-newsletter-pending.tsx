import type { JSX } from "react"

import { usePendingRoute } from "~/src/hooks/use-pending-route"

import { NEWSLETTER_TABS } from "~/src/data/newsletter"

import { PageHeaderPending } from "~/src/presentation/components/custom/page-header-pending"

export const AdminNewsletterPending = (): JSX.Element => {
  const Page = usePendingRoute("/admin/newsletter")?.options.pendingComponent

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      <PageHeaderPending actions={1} tabs={NEWSLETTER_TABS.length} />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden pt-8">{Page && <Page />}</div>
    </div>
  )
}
