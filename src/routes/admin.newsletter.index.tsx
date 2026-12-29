import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { addressRequest } from "~/src/integrations/tanstack-table/table.view"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { newsletterSubscriberZodSchemas } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.zod"
import { listNewsletterSubscribersPageQuery } from "~/src/modules/newsletter-subscriber/use-cases/list-newsletter-subscribers"

import { pageHead } from "~/src/lib/seo/page-head"

import { AdminNewsletterSubscribersPending } from "~/src/presentation/components/custom/admin/newsletter/admin-newsletter-subscribers-pending"
import {
  NEWSLETTER_SUBSCRIBER_GRID_ID,
  useNewsletterSubscriberColumns,
} from "~/src/presentation/components/custom/admin/newsletter/newsletter-subscriber-columns"
import { DataGrid } from "~/src/presentation/components/custom/data-grid/data-grid"

const NewsletterSubscribersPage = (): JSX.Element => {
  const t = useTranslations("pages.admin.newsletter.subscribers")
  const columns = useNewsletterSubscriberColumns()

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      <DataGrid
        columns={columns}
        empty={t("empty")}
        emptyDescription={t("emptyDescription")}
        id={NEWSLETTER_SUBSCRIBER_GRID_ID}
        label={t("title")}
        query={(request) => listNewsletterSubscribersPageQuery(newsletterSubscriberZodSchemas.listNewsletterSubscribers.parse(request))}
        search={t("search")}
        selectable
      />
    </div>
  )
}

export const Route = createFileRoute("/admin/newsletter/")({
  component: NewsletterSubscribersPage,

  loader: async ({ context: { queryClient, tables } }) => {
    const request = newsletterSubscriberZodSchemas.listNewsletterSubscribers.safeParse(
      addressRequest({ id: NEWSLETTER_SUBSCRIBER_GRID_ID, tables }),
    )

    if (request.success) {
      await queryClient.query({ ...listNewsletterSubscribersPageQuery(request.data), staleTime: "static" })
    }
  },

  head: pageHead,
  pendingComponent: AdminNewsletterSubscribersPending,
  staticData: { namespace: NAMESPACES.PAGES.ADMIN.NEWSLETTER.INDEX },
})
