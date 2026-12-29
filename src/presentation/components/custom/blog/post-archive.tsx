import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { BLOG } from "~/src/modules/_core/constants/blog"

import { useBlogMatches } from "~/src/hooks/blog/use-blog-matches"
import { useBlogView } from "~/src/hooks/blog/use-blog-view"

import { PostArchiveList } from "~/src/presentation/components/custom/blog/post-archive-list"

import { ROUTE_IDS } from "~/src/routes"

const route = getRouteApi(ROUTE_IDS.BLOG.INDEX)

const TITLE_ID = `${BLOG.ARCHIVE.SECTION_ID}-title`

export const PostArchive = (): JSX.Element => {
  const t = useTranslations("pages.blog.archive")

  const { posts } = route.useLoaderData()
  const { isFiltered, matches } = useBlogMatches(useBlogView().filters.q)

  return (
    <section
      aria-labelledby={TITLE_ID}
      className="scroll-mt-6 border-t border-border pt-16 md:pt-20 lg:min-h-[calc(100dvh-1rem)] lg:-scroll-mt-12 max-lg:[:root:has([data-active-filters])_&]:scroll-mt-16"
      id={BLOG.ARCHIVE.SECTION_ID}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className="text-headline-support text-balance text-foreground" id={TITLE_ID}>
          {t("title")}
        </h2>
        <p aria-live="polite" className="text-spec text-muted-foreground tabular-nums">
          {isFiltered ? t("matches", { count: matches.length }) : t("count", { count: posts.length })}
        </p>
      </div>
      <PostArchiveList />
    </section>
  )
}
