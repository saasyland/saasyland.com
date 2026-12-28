import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import type { Blog } from "~/src/modules/_core/types/blog"

import { useFormat } from "~/src/hooks/intl/use-format"

export const BlogPostDateCell = ({ date }: { readonly date: Blog["postRow"]["date"] | Blog["postRow"]["updated"] }): JSX.Element => {
  const t = useTranslations("pages.admin.blog.table")
  const format = useFormat()

  if (date) {
    return <span className="text-sm text-foreground">{format.date({ format: I18N.FORMATS.dateTime.calendarDate, value: date })}</span>
  }

  return <span className="text-sm text-muted-foreground">{t("notUpdated")}</span>
}
