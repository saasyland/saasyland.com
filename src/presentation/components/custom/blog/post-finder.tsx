import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { useBlogView } from "~/src/hooks/blog/use-blog-view"
import { useSearchDraft } from "~/src/hooks/browser/use-search-draft"

import { omit } from "~/src/lib/collections/omit"

import { PostFinderActiveFilters } from "~/src/presentation/components/custom/blog/post-finder-active-filters"
import { PostFinderFiltersSheet } from "~/src/presentation/components/custom/blog/post-finder-filters-sheet"
import { PostFinderIndex } from "~/src/presentation/components/custom/blog/post-finder-index"
import { PostFinderSearch } from "~/src/presentation/components/custom/blog/post-finder-search"
import { PostFinderSortOptions } from "~/src/presentation/components/custom/blog/post-finder-sort-options"
import { PostFinderTopicPreview } from "~/src/presentation/components/custom/blog/post-finder-topic-preview"

import { POST_FINDER_CLASSES } from "~/src/presentation/styles/classes/blog"

export const PostFinder = (): JSX.Element => {
  const t = useTranslations("pages.blog.archive")

  const { filters, isIndex, show } = useBlogView()
  const { draft, setDraft } = useSearchDraft(filters.q)

  const searchFor = (value: string): void => {
    if (value.trim().length === 0) {
      show(omit({ keys: ["q"], object: filters }))

      return
    }

    show({ ...filters, q: value })
  }

  return (
    <aside aria-label={t("finder")} className={POST_FINDER_CLASSES.BAR}>
      <div className={POST_FINDER_CLASSES.PANEL}>
        <div className="flex shrink-0 items-center gap-2">
          <PostFinderSearch
            onChange={(value) => {
              setDraft(value)
              if (isIndex) {
                searchFor(value)
              }
            }}
            onSubmit={searchFor}
            value={draft}
          />
          <PostFinderFiltersSheet
            onShowResults={() => {
              searchFor(draft)
            }}
            query={draft}
          />
        </div>
        <PostFinderActiveFilters />
        <div className={POST_FINDER_CLASSES.BODY}>
          <PostFinderSortOptions />
          <PostFinderTopicPreview />
          <PostFinderIndex query={draft} />
        </div>
      </div>
    </aside>
  )
}
