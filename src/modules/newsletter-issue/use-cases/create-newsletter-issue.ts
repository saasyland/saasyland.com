import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, count, eq } from "drizzle-orm"

import { authorized, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"
import { AUDIT_LOG_ACTION } from "~/src/modules/audit-log/audit-log.constants"
import { recordRequestAuditEvent } from "~/src/modules/audit-log/use-cases/record-audit-event"
import { issueAudience } from "~/src/modules/newsletter-issue/newsletter-issue.audience"
import { NEWSLETTER_ISSUE_MUTATION_KEYS, NEWSLETTER_ISSUE_RATE_LIMIT } from "~/src/modules/newsletter-issue/newsletter-issue.constants"
import { newsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.schema"
import type { NewsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.types"
import { hasSameTexts } from "~/src/modules/newsletter-issue/newsletter-issue.utils"
import { newsletterIssueZodSchemas } from "~/src/modules/newsletter-issue/newsletter-issue.zod"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"

export const createNewsletterIssue = createServerFn({ method: "POST" })
  .middleware([authorized({ newsletter: ["create"] }), withRateLimit({ ...NEWSLETTER_ISSUE_RATE_LIMIT, kind: "create-newsletter-issue" })])
  .validator((input: NewsletterIssue["createNewsletterIssue"]) => newsletterIssueZodSchemas.createNewsletterIssue.parse(input))
  .handler(async ({ context: { auth }, data: { body, issueId, subject } }) => {
    const createdAt = new Date()
    const audience = await db
      .select({ total: count() })
      .from(newsletterSubscriber)
      .where(and(...issueAudience(createdAt)))
    const recipientCount = audience.reduce((sum, { total }) => sum + total, 0)

    const created = await db
      .insert(newsletterIssue)
      .values({ body, createdAt, id: issueId, recipientCount, subject, updatedAt: createdAt })
      .onConflictDoNothing({ target: newsletterIssue.id })
      .returning({ id: newsletterIssue.id })

    if (created.length > 0) {
      await recordRequestAuditEvent({ action: AUDIT_LOG_ACTION.SEND_NEWSLETTER, actorId: auth.user.id, targetId: issueId })

      return { issueId }
    }

    const saved = await db
      .select({ body: newsletterIssue.body, subject: newsletterIssue.subject })
      .from(newsletterIssue)
      .where(eq(newsletterIssue.id, issueId))

    if (!saved.some((stored) => hasSameTexts({ sent: { body, subject }, stored }))) {
      throw new AppError(ERROR_CODES.CONFLICT)
    }

    return { issueId }
  })

export const createNewsletterIssueMutation = mutationOptions({
  mutationFn: (data: NewsletterIssue["createNewsletterIssue"]) => createNewsletterIssue({ data }),
  mutationKey: NEWSLETTER_ISSUE_MUTATION_KEYS.CREATE,
})
