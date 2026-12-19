import type { JSX } from "react"

import type { NewsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.types"

export const NewsletterIssueSubjectCell = ({ subject }: Readonly<Pick<NewsletterIssue["listRow"], "subject">>): JSX.Element => (
  <span className="block truncate font-medium text-foreground" title={subject}>
    {subject}
  </span>
)
