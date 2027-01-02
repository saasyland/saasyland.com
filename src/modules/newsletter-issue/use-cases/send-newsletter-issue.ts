import { createElement } from "react"

import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, asc, eq, isNull, lte, or, sql } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { RESEND } from "~/src/integrations/resend/resend.constants"
import { sendBatchEmails } from "~/src/integrations/resend/resend.utils"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { HTTP } from "~/src/modules/_core/constants/http"
import { TIME } from "~/src/modules/_core/constants/time"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { NEWSLETTER_ISSUE } from "~/src/modules/newsletter-issue/newsletter-issue.constants"
import { newsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.schema"
import { afterRecipient, issueAudience } from "~/src/modules/newsletter-issue/newsletter-issue.server"
import type { NewsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.types"
import { issueContent } from "~/src/modules/newsletter-issue/newsletter-issue.utils"
import { newsletterIssueZodSchemas } from "~/src/modules/newsletter-issue/newsletter-issue.zod"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"
import { newsletterUrl } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.utils"
import { withRateLimit } from "~/src/modules/rate-limit/rate-limit.middleware"

import { attemptAsync } from "~/src/lib/errors/result"

import { NewsletterIssueEmail } from "~/src/presentation/emails/newsletter-issue-email"
import { ROUTES } from "~/src/routes"

const progressOf = ({
  isClaimed,
  issue: { id, recipientCount, sentCount, status },
}: {
  readonly isClaimed: boolean
  readonly issue: NewsletterIssue["select"]
}) => ({
  isClaimed,
  issueId: id,
  recipientCount,
  sentCount,
  status,
})

const leaseUntil = (now: Date): Date => new Date(now.getTime() + NEWSLETTER_ISSUE.LEASE_SECONDS * TIME.MILLISECONDS_PER_SECOND)

const nextRecipients = (
  issue: NewsletterIssue["select"],
): Promise<Pick<NewsletterSubscriber["select"], "email" | "id" | "locale" | "unsubscribeToken">[]> =>
  db
    .select({
      email: newsletterSubscriber.email,
      id: newsletterSubscriber.id,
      locale: newsletterSubscriber.locale,
      unsubscribeToken: newsletterSubscriber.unsubscribeToken,
    })
    .from(newsletterSubscriber)
    .where(and(...issueAudience(issue.createdAt), ...afterRecipient(issue.lastRecipientId)))
    .orderBy(asc(newsletterSubscriber.id))
    .limit(RESEND.BATCH_LIMIT)

const issueEmail = ({
  issue,
  recipient,
}: {
  readonly issue: NewsletterIssue["select"]
  readonly recipient: Pick<NewsletterSubscriber["select"], "email" | "id" | "locale" | "unsubscribeToken">
}) => {
  const { locale, paragraphs, subject } = issueContent({ locale: recipient.locale, texts: issue })
  const url = newsletterUrl({ locale: recipient.locale, pathname: ROUTES.NEWSLETTER.UNSUBSCRIBE, token: recipient.unsubscribeToken })

  return {
    headers: {
      [RESEND.EMAIL_HEADER.LIST_UNSUBSCRIBE]: `<${url}>`,
      [RESEND.EMAIL_HEADER.LIST_UNSUBSCRIBE_POST]: RESEND.ONE_CLICK_UNSUBSCRIBE,
    },
    locale,
    namespace: NAMESPACES.EMAILS.NEWSLETTER_ISSUE_EMAIL,
    react: createElement(NewsletterIssueEmail, { paragraphs, subject, unsubscribeUrl: url }),
    subject,
    to: recipient.email,
  }
}

const sendBatch = async ({
  issue,
}: {
  readonly issue: NewsletterIssue["select"]
}): Promise<{ readonly isDone: boolean; readonly sent: NewsletterIssue["select"] }> => {
  const recipients = await nextRecipients(issue)
  const [last] = recipients.toReversed()

  if (last) {
    const accepted = await sendBatchEmails({
      emails: recipients.map((recipient) => issueEmail({ issue, recipient })),
      idempotency: {
        purpose: NEWSLETTER_ISSUE.EMAIL_PURPOSE.NEWSLETTER_ISSUE,
        token: [issue.id, ...recipients.map(({ id }) => id)].join(":"),
      },
    })

    const sent = { ...issue, lastRecipientId: last.id, sentCount: issue.sentCount + accepted.length }
    await db
      .update(newsletterIssue)
      .set({ lastRecipientId: sent.lastRecipientId, leaseExpiresAt: leaseUntil(new Date()), sentCount: sent.sentCount })
      .where(eq(newsletterIssue.id, issue.id))

    return { isDone: recipients.length < RESEND.BATCH_LIMIT, sent }
  }

  return { isDone: true, sent: issue }
}

const releaseLease = (issueId: NewsletterIssue["select"]["id"]) =>
  db
    .update(newsletterIssue)
    .set({ leaseExpiresAt: sql`null` })
    .where(eq(newsletterIssue.id, issueId))

const sendBatches = async ({
  batchesLeft,
  issue,
}: {
  readonly batchesLeft: number
  readonly issue: NewsletterIssue["select"]
}): Promise<NewsletterIssue["select"]> => {
  const { isDone, sent } = await sendBatch({ issue })

  if (isDone) {
    await db
      .update(newsletterIssue)
      .set({ leaseExpiresAt: sql`null`, sentAt: new Date(), status: NEWSLETTER_ISSUE.STATUS.SENT })
      .where(eq(newsletterIssue.id, issue.id))

    return { ...sent, status: NEWSLETTER_ISSUE.STATUS.SENT }
  }

  if (batchesLeft > 1) {
    return sendBatches({ batchesLeft: batchesLeft - 1, issue: sent })
  }

  await releaseLease(issue.id)

  return sent
}

export const sendNewsletterIssue = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([
    withRateLimit({ ...NEWSLETTER_ISSUE.RATE_LIMIT, mutationKey: NEWSLETTER_ISSUE.MUTATION_KEYS.SEND }),
    authorized({ newsletter: ["send"] }),
  ])
  .validator((input: NewsletterIssue["sendNewsletterIssue"]) => newsletterIssueZodSchemas.sendNewsletterIssue.parse(input))
  .handler(async ({ data: { issueId } }) => {
    const now = new Date()
    const isUnleased = or(isNull(newsletterIssue.leaseExpiresAt), lte(newsletterIssue.leaseExpiresAt, now))
    const [claimed] = await db
      .update(newsletterIssue)
      .set({ leaseExpiresAt: leaseUntil(now) })
      .where(and(eq(newsletterIssue.id, issueId), eq(newsletterIssue.status, NEWSLETTER_ISSUE.STATUS.SENDING), isUnleased))
      .returning()

    if (claimed) {
      const sent = await attemptAsync(() => sendBatches({ batchesLeft: NEWSLETTER_ISSUE.BATCHES_PER_STEP, issue: claimed }))
      if (sent.ok) {
        return progressOf({ isClaimed: true, issue: sent.value })
      }

      await releaseLease(issueId)
      throw sent.error
    }

    const issue = foundRow(await db.select().from(newsletterIssue).where(eq(newsletterIssue.id, issueId)).limit(1))

    return progressOf({ isClaimed: false, issue })
  })

const sendUntilDone = async (data: NewsletterIssue["sendNewsletterIssue"]): Promise<Awaited<ReturnType<typeof sendNewsletterIssue>>> => {
  const progress = await sendNewsletterIssue({ data })

  return progress.isClaimed && progress.status === NEWSLETTER_ISSUE.STATUS.SENDING ? sendUntilDone(data) : progress
}

export const sendNewsletterIssueMutation = mutationOptions({
  mutationFn: sendUntilDone,
  mutationKey: NEWSLETTER_ISSUE.MUTATION_KEYS.SEND,
})
