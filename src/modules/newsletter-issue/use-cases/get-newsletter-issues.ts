import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { type SQL, and, count, desc } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { anyTranslationContains, oneOf, sortedBy, withinDates } from "~/src/integrations/drizzle-orm/drizzle.search"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { NEWSLETTER_ISSUE } from "~/src/modules/newsletter-issue/newsletter-issue.constants"
import { newsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.schema"
import type { NewsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.types"
import { issueContent, issueLocale } from "~/src/modules/newsletter-issue/newsletter-issue.utils"
import { newsletterIssueZodSchemas } from "~/src/modules/newsletter-issue/newsletter-issue.zod"

import { totalOf } from "~/src/lib/collections/total"

const sortColumns = {
  createdAt: newsletterIssue.createdAt,
  sentAt: newsletterIssue.sentAt,
  sentCount: newsletterIssue.sentCount,
  status: newsletterIssue.status,
}

const searched = (search: string | undefined): SQL[] =>
  search ? [anyTranslationContains({ column: newsletterIssue.subject, text: search })] : []

const matching = ({
  filters: { createdAt, status },
  search,
}: {
  readonly filters: NewsletterIssue["issueFilters"]
  readonly search: string | undefined
}): SQL | undefined =>
  and(
    ...searched(search),
    ...withinDates({ expression: newsletterIssue.createdAt, range: createdAt }),
    ...oneOf({ column: newsletterIssue.status, values: status }),
  )

export const getNewsletterIssues = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ newsletter: ["read"] })])
  .validator((input: NewsletterIssue["getNewsletterIssues"]) => newsletterIssueZodSchemas.getNewsletterIssues.parse(input))
  .handler(async ({ data }) => {
    const where = matching({ filters: data.filters, search: data.search })
    const [rows, totals] = await db.batch([
      db
        .select({
          body: newsletterIssue.body,
          createdAt: newsletterIssue.createdAt,
          id: newsletterIssue.id,
          recipientCount: newsletterIssue.recipientCount,
          sentAt: newsletterIssue.sentAt,
          sentCount: newsletterIssue.sentCount,
          status: newsletterIssue.status,
          subject: newsletterIssue.subject,
        })
        .from(newsletterIssue)
        .where(where)
        .orderBy(...sortedBy({ columns: sortColumns, sorting: data.sorting }), desc(newsletterIssue.createdAt), desc(newsletterIssue.id))
        .limit(data.pageSize)
        .offset(data.pageIndex * data.pageSize),
      db.select({ total: count() }).from(newsletterIssue).where(where),
    ])

    return {
      rows: rows.map(({ body, createdAt, id, recipientCount, sentAt, sentCount, status, subject }) => ({
        createdAt,
        id,
        locales: I18N.SUPPORTED_LOCALES.filter((locale) => issueLocale({ locale, texts: { body, subject } }) === locale),
        recipientCount,
        sentAt,
        sentCount,
        status,
        subject: issueContent({ locale: I18N.DEFAULT_LOCALE, texts: { body, subject } }).subject,
      })),
      total: totalOf({ rows: totals, value: ({ total }) => total }),
    }
  })

export const newsletterIssuesPageQuery = (input: NewsletterIssue["getNewsletterIssues"] = {}) =>
  queryOptions<Awaited<ReturnType<typeof getNewsletterIssues>>>({
    queryFn: ({ signal }) => getNewsletterIssues({ data: input, signal }),
    queryKey: [...NEWSLETTER_ISSUE.QUERY_KEYS.LIST, newsletterIssueZodSchemas.getNewsletterIssues.parse(input)],
  })
