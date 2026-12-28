import type { JSX, MouseEvent } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { BLOG } from "~/src/modules/_core/constants/blog"

import { useBlogMatches } from "~/src/hooks/blog/use-blog-matches"
import { useBlogView } from "~/src/hooks/blog/use-blog-view"

import { opensElsewhere } from "~/src/lib/navigation/opens-elsewhere"

import { PostArchiveEmpty } from "~/src/presentation/components/custom/blog/post-archive-empty"
import { PostRow } from "~/src/presentation/components/custom/blog/post-row"
import { HighlightGroup } from "~/src/presentation/components/custom/highlight/highlight-group"
import { CtaLink } from "~/src/presentation/components/custom/navigation/cta-link"

import { ROUTES, ROUTE_IDS } from "~/src/routes"

const route = getRouteApi(ROUTE_IDS.BLOG.INDEX)

export const PostArchiveList = (): JSX.Element => {
  const t = useTranslations("pages.blog.archive")

  const navigate = route.useNavigate()
  const { filters, page } = useBlogView()
  const { matches } = useBlogMatches(filters.q)

  if (matches.length === 0) {
    return <PostArchiveEmpty />
  }

  const shown = matches.slice(0, page * BLOG.ARCHIVE.PAGE_SIZE)

  const loadMore = (event: MouseEvent<HTMLAnchorElement>): void => {
    if (opensElsewhere(event)) {
      return
    }

    event.preventDefault()
    void navigate({ replace: true, resetScroll: false, search: (previous) => ({ ...previous, page: page + 1 }) })
  }

  return (
    <>
      <HighlightGroup className="-mx-4 mt-10 divide-y divide-border border-y border-border md:-mx-6" name="blog-highlight">
        {shown.map((post) => (
          <PostRow isUpdated={filters.sort === BLOG.SORT.UPDATED} key={post.url} post={post} />
        ))}
      </HighlightGroup>

      {shown.length < matches.length && (
        <div className="mt-10 flex flex-col items-center gap-4">
          <p className="text-spec text-muted-foreground tabular-nums">{t("showing", { shown: shown.length, total: matches.length })}</p>
          <CtaLink variant="secondary" onClick={loadMore} params={{ page: String(page + 1) }} to={ROUTES.BLOG.PAGE}>
            {t("loadMore")}
          </CtaLink>
        </div>
      )}
    </>
  )
}
