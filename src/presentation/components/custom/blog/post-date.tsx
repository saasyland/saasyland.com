import type { JSX } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import type { BlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"

import { PostTimeContext } from "~/src/presentation/components/custom/blog/post-time-context"
import { POST_TIME_TAGS } from "~/src/presentation/components/custom/blog/post-time-tags"

interface PostDateProps {
  readonly isUpdated?: boolean
  readonly post: Pick<BlogPostSummary, "date" | "updated">
}

export const PostDate = ({ isUpdated = false, post }: PostDateProps): JSX.Element => {
  const t = useTranslations("pages.blog.post")
  const format = useFormatter()

  const value = new Date(isUpdated ? (post.updated ?? post.date) : post.date)
  const date = format.dateTime(value, "calendarDate")
  const time = { className: "whitespace-nowrap", dateTime: value.toISOString() }

  if (!isUpdated) {
    return <time {...time}>{date}</time>
  }

  return <PostTimeContext value={time}>{t.rich("updated", { ...POST_TIME_TAGS, date })}</PostTimeContext>
}
