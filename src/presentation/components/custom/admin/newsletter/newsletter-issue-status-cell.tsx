import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { NEWSLETTER_ISSUE } from "~/src/modules/newsletter-issue/newsletter-issue.constants"
import type { NewsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.types"

import { Badge, type BadgeVariant } from "~/src/presentation/components/shadcn/badge"

const NEWSLETTER_ISSUE_STATUS_BADGES: Record<NewsletterIssue["select"]["status"], BadgeVariant> = {
  [NEWSLETTER_ISSUE.STATUS.SENDING]: "warning",
  [NEWSLETTER_ISSUE.STATUS.SENT]: "accent",
}

export const NewsletterIssueStatusCell = ({ status }: { readonly status: NewsletterIssue["select"]["status"] }): JSX.Element => {
  const t = useTranslations("pages.admin.newsletter.issues.status")

  return <Badge variant={NEWSLETTER_ISSUE_STATUS_BADGES[status]}>{t(status)}</Badge>
}
