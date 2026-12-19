import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { useFormatter, useTranslations } from "use-intl/react"

import { BLOG_AUTHORS } from "~/src/data/blog"

import { PostTimeContext } from "~/src/presentation/components/custom/blog/post-time-context"
import { POST_TIME_TAGS } from "~/src/presentation/components/custom/blog/post-time-tags"

const route = getRouteApi("/_site/_marketing/blog/$")

const META_ITEM = "flex items-center gap-3 after:text-border after:content-['·'_/_''] last:after:hidden"

export const PostMeta = (): JSX.Element => {
  const { post } = route.useLoaderData()
  const t = useTranslations("pages.blog")
  const format = useFormatter()

  const published = new Date(post.date)
  const updated = new Date(post.updated ?? post.date)
  const publishedTime = { className: "tabular-nums", dateTime: published.toISOString() }
  const updatedTime = { className: "tabular-nums", dateTime: updated.toISOString() }
  const dateOf = (value: Date): string => format.dateTime(value, "calendarDate", { month: "long" })
  const tags = post.tags.map((tag) => t(`tags.${tag}`)).join(", ")
  const details = [BLOG_AUTHORS[post.author].name, t("post.readingTime", { minutes: post.readingTimeMinutes }), tags].filter(
    (item) => item.trim().length > 0,
  )

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 py-1 text-body-sm text-muted-foreground tabular-nums">
      <span className={META_ITEM}>
        <span className="flex items-center gap-2.5">
          <span aria-hidden className="size-1.25 shrink-0 rounded-full bg-ring" />
          <span>
            <PostTimeContext value={publishedTime}>
              {t.rich("post.published", { ...POST_TIME_TAGS, date: dateOf(published) })}
            </PostTimeContext>
          </span>
        </span>
      </span>
      {updated.getTime() > published.getTime() && (
        <span className={META_ITEM}>
          <span>
            <PostTimeContext value={updatedTime}>{t.rich("post.updated", { ...POST_TIME_TAGS, date: dateOf(updated) })}</PostTimeContext>
          </span>
        </span>
      )}
      {details.map((item) => (
        <span className={META_ITEM} key={item}>
          {item}
        </span>
      ))}
    </div>
  )
}
