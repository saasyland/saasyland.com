import type { JSX } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import type { NewsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.types"

export const NewsletterIssueDateCell = ({ date }: { readonly date: NewsletterIssue["listRow"]["sentAt"] }): JSX.Element => {
  const t = useTranslations()
  const format = useFormatter()

  if (date === null) {
    return <span className="text-sm text-muted-foreground">{t("pages.admin.newsletter.issues.notSent")}</span>
  }

  return (
    <time className="text-sm text-muted-foreground" dateTime={date.toISOString()} title={t("auth.dates.dateTime", { value: date })}>
      {format.dateTime(date, "date")}
    </time>
  )
}
