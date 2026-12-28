import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { useFormat } from "~/src/hooks/intl/use-format"

export const NoteFacts = ({ post }: { readonly post: Fumadocs["blogPostSummary"] }): JSX.Element => {
  const t = useTranslations("pages.landing.notes")
  const format = useFormat()

  return (
    <p className="text-spec text-muted-foreground tabular-nums">
      <time dateTime={post.date}>{format.date({ format: I18N.FORMATS.dateTime.calendarDate, value: post.date })}</time>
      <span aria-hidden className="mx-2 text-border">
        ·
      </span>
      {t("readingTime", { minutes: post.readingTimeMinutes })}
    </p>
  )
}
