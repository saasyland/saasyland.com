import type { JSX } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import type { BlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"

export const NoteFacts = ({ post }: { readonly post: BlogPostSummary }): JSX.Element => {
  const t = useTranslations("pages.landing.notes")
  const format = useFormatter()

  return (
    <p className="text-spec text-muted-foreground tabular-nums">
      <time dateTime={new Date(post.date).toISOString()}>{format.dateTime(new Date(post.date), "calendarDate")}</time>
      <span aria-hidden className="mx-2 text-border">
        ·
      </span>
      {t("readingTime", { minutes: post.readingTimeMinutes })}
    </p>
  )
}
