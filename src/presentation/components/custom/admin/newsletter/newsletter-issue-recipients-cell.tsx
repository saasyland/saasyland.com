import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { NewsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.types"

export const NewsletterIssueRecipientsCell = ({
  recipientCount,
  sentCount,
}: Readonly<Pick<NewsletterIssue["listRow"], "recipientCount" | "sentCount">>): JSX.Element => {
  const t = useTranslations("pages.admin.newsletter.issues")

  return <span className="text-sm text-foreground tabular-nums">{t("recipients", { recipients: recipientCount, sent: sentCount })}</span>
}
