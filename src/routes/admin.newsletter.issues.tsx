import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { addressRequest } from "~/src/integrations/tanstack-table/table.view"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { newsletterIssueZodSchemas } from "~/src/modules/newsletter-issue/newsletter-issue.zod"
import { getNewsletterIssuesPageQuery } from "~/src/modules/newsletter-issue/use-cases/get-newsletter-issues"

import { pageHead } from "~/src/lib/seo/page-head"

import { AdminNewsletterIssuesPending } from "~/src/presentation/components/custom/admin/newsletter/admin-newsletter-issues-pending"
import {
  NEWSLETTER_ISSUE_GRID_ID,
  useNewsletterIssueColumns,
} from "~/src/presentation/components/custom/admin/newsletter/newsletter-issue-columns"
import { DataGrid } from "~/src/presentation/components/custom/data-grid/data-grid"

const NewsletterIssuesPage = (): JSX.Element => {
  const t = useTranslations("pages.admin.newsletter.issues")
  const columns = useNewsletterIssueColumns()

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      <DataGrid
        columns={columns}
        empty={t("empty")}
        emptyDescription={t("emptyDescription")}
        id={NEWSLETTER_ISSUE_GRID_ID}
        label={t("title")}
        query={(request) => getNewsletterIssuesPageQuery(newsletterIssueZodSchemas.getNewsletterIssues.parse(request))}
        search={t("search")}
      />
    </div>
  )
}

export const Route = createFileRoute("/admin/newsletter/issues")({
  component: NewsletterIssuesPage,

  loader: async ({ context: { queryClient, tables } }) => {
    const request = newsletterIssueZodSchemas.getNewsletterIssues.safeParse(addressRequest({ id: NEWSLETTER_ISSUE_GRID_ID, tables }))

    if (request.success) {
      await queryClient.query({ ...getNewsletterIssuesPageQuery(request.data), staleTime: "static" })
    }
  },

  head: pageHead,
  pendingComponent: AdminNewsletterIssuesPending,
  staticData: { namespace: NAMESPACES.PAGES.ADMIN.NEWSLETTER.INDEX },
})
