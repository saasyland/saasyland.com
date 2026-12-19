import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { NewsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.types"

export const NewsletterIssueLocalesCell = ({ locales }: Readonly<Pick<NewsletterIssue["listRow"], "locales">>): JSX.Element => {
  const t = useTranslations("pages.admin.newsletter.issues")

  return <span className="text-sm text-muted-foreground tabular-nums">{t("locales", { count: locales.length })}</span>
}
