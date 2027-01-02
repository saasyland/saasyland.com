import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, count, eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { AppError } from "~/src/modules/_core/utils/errors"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import { recordRequestAuditEvent } from "~/src/modules/audit-log/use-cases/record-audit-event"
import { NEWSLETTER_ISSUE } from "~/src/modules/newsletter-issue/newsletter-issue.constants"
import { newsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.schema"
import { issueAudience } from "~/src/modules/newsletter-issue/newsletter-issue.server"
import type { NewsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.types"
import { hasSameTexts } from "~/src/modules/newsletter-issue/newsletter-issue.utils"
import { newsletterIssueZodSchemas } from "~/src/modules/newsletter-issue/newsletter-issue.zod"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import { withRateLimit } from "~/src/modules/rate-limit/rate-limit.middleware"

import { totalOf } from "~/src/lib/collections/total"

export const createNewsletterIssue = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([
    withRateLimit({ ...NEWSLETTER_ISSUE.RATE_LIMIT, mutationKey: NEWSLETTER_ISSUE.MUTATION_KEYS.CREATE }),
    authorized({ newsletter: ["create"] }),
  ])
  .validator((input: NewsletterIssue["createNewsletterIssue"]) => newsletterIssueZodSchemas.createNewsletterIssue.parse(input))
  .handler(async ({ context: { auth }, data: { body, issueId, subject } }) => {
    const createdAt = new Date()
    const audience = await db
      .select({ total: count() })
      .from(newsletterSubscriber)
      .where(and(...issueAudience(createdAt)))
    const recipientCount = totalOf({ rows: audience, value: ({ total }) => total })

    const [created] = await db
      .insert(newsletterIssue)
      .values({ body, createdAt, id: issueId, recipientCount, subject, updatedAt: createdAt })
      .onConflictDoNothing({ target: newsletterIssue.id })
      .returning({ id: newsletterIssue.id })

    if (created) {
      await recordRequestAuditEvent({ action: AUDIT_LOG.ACTION.SEND_NEWSLETTER, actorId: auth.user.id, targetId: issueId })

      return { issueId }
    }

    const saved = await db
      .select({ body: newsletterIssue.body, subject: newsletterIssue.subject })
      .from(newsletterIssue)
      .where(eq(newsletterIssue.id, issueId))

    if (saved.some((stored) => hasSameTexts({ sent: { body, subject }, stored }))) {
      return { issueId }
    }

    throw new AppError(ERROR_CODES.CONFLICT)
  })

export const createNewsletterIssueMutation = mutationOptions({
  mutationFn: (data: NewsletterIssue["createNewsletterIssue"]) => createNewsletterIssue({ data }),
  mutationKey: NEWSLETTER_ISSUE.MUTATION_KEYS.CREATE,
})
