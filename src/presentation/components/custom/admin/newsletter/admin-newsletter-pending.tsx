import type { JSX } from "react"

import { NEWSLETTER_TABS } from "~/src/data/newsletter"

import { PageHeaderPending } from "~/src/presentation/components/custom/page/page-header-pending"
import { PagePending } from "~/src/presentation/components/custom/page/page-pending"

export const AdminNewsletterPending = (): JSX.Element => (
  <div className="flex min-h-0 w-full flex-1 flex-col">
    <PageHeaderPending actions={1} tabs={NEWSLETTER_TABS.length} />
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden pt-8">
      <PagePending layout="/admin/newsletter" />
    </div>
  </div>
)
