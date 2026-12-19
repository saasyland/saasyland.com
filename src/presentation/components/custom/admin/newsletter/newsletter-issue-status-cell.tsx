import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { NEWSLETTER_ISSUE_STATUS, type NewsletterIssueStatus } from "~/src/modules/newsletter-issue/newsletter-issue.constants"

import { Badge, type BadgeVariant } from "~/src/presentation/components/shadcn/badge"

const NEWSLETTER_ISSUE_STATUS_BADGES: Record<NewsletterIssueStatus, BadgeVariant> = {
  [NEWSLETTER_ISSUE_STATUS.SENDING]: "warning",
  [NEWSLETTER_ISSUE_STATUS.SENT]: "accent",
}

export const NewsletterIssueStatusCell = ({ status }: { readonly status: NewsletterIssueStatus }): JSX.Element => {
  const t = useTranslations("pages.admin.newsletter.issues.status")

  return <Badge variant={NEWSLETTER_ISSUE_STATUS_BADGES[status]}>{t(status)}</Badge>
}
