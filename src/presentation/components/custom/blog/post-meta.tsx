import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { useBlogAuthor } from "~/src/hooks/blog/use-blog-author"

import { PostMetaDate } from "~/src/presentation/components/custom/blog/post-meta-date"

import { ROUTE_IDS } from "~/src/routes"

const route = getRouteApi(ROUTE_IDS.BLOG.POST)

const META_ITEM = "flex items-center gap-3 after:text-border after:content-['·'/''] last:after:hidden"

export const PostMeta = (): JSX.Element => {
  const t = useTranslations("pages.blog")

  const { post } = route.useLoaderData()
  const { name } = useBlogAuthor()
  const tags = post.tags.map((tag) => t(`tags.${tag}`)).join(", ")
  const details = [name, t("post.readingTime", { minutes: post.readingTimeMinutes }), tags].filter(Boolean)

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 py-1 text-body-sm text-muted-foreground tabular-nums">
      <span className={META_ITEM}>
        <span className="flex items-center gap-2.5">
          <span aria-hidden className="size-1.25 shrink-0 rounded-full bg-ring" />
          <PostMetaDate value={post.date} />
        </span>
      </span>
      {post.updated && post.updated > post.date && (
        <span className={META_ITEM}>
          <PostMetaDate isUpdated value={post.updated} />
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
