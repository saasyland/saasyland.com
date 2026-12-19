import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { useFormatter, useTranslations } from "use-intl/react"

import { BLOG_AUTHORS } from "~/src/data/blog"

import { PostTime } from "~/src/presentation/components/custom/blog/post-time"

const route = getRouteApi("/_site/_marketing/blog/$")

const META_ITEM = "flex items-center gap-3 after:text-border after:content-['·'_/_''] last:after:hidden"

export const PostMeta = (): JSX.Element => {
  const { post } = route.useLoaderData()
  const t = useTranslations("pages.blog")
  const format = useFormatter()

  const published = new Date(post.date)
  const updated = new Date(post.updated ?? post.date)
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
            {t.rich("post.published", {
              date: dateOf(published),

              time: (chunks) => (
                <PostTime className="tabular-nums" value={published}>
                  {chunks}
                </PostTime>
              ),
            })}
          </span>
        </span>
      </span>
      {updated.getTime() > published.getTime() && (
        <span className={META_ITEM}>
          <span>
            {t.rich("post.updated", {
              date: dateOf(updated),

              time: (chunks) => (
                <PostTime className="tabular-nums" value={updated}>
                  {chunks}
                </PostTime>
              ),
            })}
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
