import type { JSX, ReactNode } from "react"

import { useTranslations } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { useFormat } from "~/src/hooks/intl/use-format"

interface PostMetaDateProps {
  readonly isUpdated?: boolean
  readonly value: string
}

export const PostMetaDate = ({ isUpdated = false, value }: PostMetaDateProps): JSX.Element => {
  const t = useTranslations("pages.blog.post")
  const format = useFormat()

  const date = format.date({ format: I18N.FORMATS.dateTime.calendarDateLong, value })
  const time = (chunks: ReactNode): JSX.Element => <time dateTime={value}>{chunks}</time>

  return <span>{isUpdated ? t.rich("updated", { date, time }) : t.rich("published", { date, time })}</span>
}
