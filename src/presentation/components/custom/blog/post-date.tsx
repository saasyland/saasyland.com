import type { JSX, ReactNode } from "react"

import { useTranslations } from "use-intl/react"

import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { useFormat } from "~/src/hooks/intl/use-format"

interface PostDateProps {
  readonly isUpdated?: boolean
  readonly post: Pick<Fumadocs["blogPostSummary"], "date" | "updated">
}

export const PostDate = ({ isUpdated = false, post }: PostDateProps): ReactNode => {
  const t = useTranslations("pages.blog.post")
  const format = useFormat()

  const value = isUpdated ? (post.updated ?? post.date) : post.date
  const date = format.date({ format: I18N.FORMATS.dateTime.calendarDate, value })

  const time = (chunks: ReactNode): JSX.Element => (
    <time className="whitespace-nowrap" dateTime={value}>
      {chunks}
    </time>
  )

  return isUpdated ? t.rich("updated", { date, time }) : time(date)
}
