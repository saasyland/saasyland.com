import type { ReactNode } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import type { BlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"

interface PostDateProps {
  readonly isUpdated?: boolean
  readonly post: Pick<BlogPostSummary, "date" | "updated">
}

export const PostDate = ({ isUpdated = false, post }: PostDateProps): ReactNode => {
  const t = useTranslations("pages.blog.post")
  const format = useFormatter()

  const value = new Date(isUpdated ? (post.updated ?? post.date) : post.date)
  const date = format.dateTime(value, "calendarDate")
  const dateTime = value.toISOString()

  if (isUpdated) {
    return t.rich("updated", {
      date,

      time: (chunks) => (
        <time className="whitespace-nowrap" dateTime={dateTime}>
          {chunks}
        </time>
      ),
    })
  }

  return (
    <time className="whitespace-nowrap" dateTime={dateTime}>
      {date}
    </time>
  )
}
