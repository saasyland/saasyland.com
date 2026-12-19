import type { ReactNode } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import type { BlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"

import { PostTime } from "~/src/presentation/components/custom/blog/post-time"

const TIME_CLASS = "whitespace-nowrap"

interface PostDateProps {
  readonly isUpdated?: boolean
  readonly post: Pick<BlogPostSummary, "date" | "updated">
}

export const PostDate = ({ isUpdated = false, post }: PostDateProps): ReactNode => {
  const t = useTranslations("pages.blog.post")
  const format = useFormatter()

  if (!isUpdated) {
    const published = new Date(post.date)

    return (
      <PostTime className={TIME_CLASS} value={published}>
        {format.dateTime(published, "calendarDate")}
      </PostTime>
    )
  }

  const updated = new Date(post.updated ?? post.date)

  return t.rich("updated", {
    date: format.dateTime(updated, "calendarDate"),

    time: (chunks) => (
      <PostTime className={TIME_CLASS} value={updated}>
        {chunks}
      </PostTime>
    ),
  })
}
