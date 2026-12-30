import { type JSX, useState, useTransition } from "react"

import { useTranslations } from "use-intl/react"

import { useBlogView } from "~/src/hooks/blog/use-blog-view"

import { omit } from "~/src/lib/collections/omit"
import { omitEmpty } from "~/src/lib/collections/omit-empty"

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
  const [typed, setTyped] = useState("")
  const [isSearching, startSearch] = useTransition()

  const query = isIndex && !isSearching ? (filters.q ?? "") : typed

  const searchFor = (text: string): void => {
    setTyped(text)
    startSearch(() => show({ ...omit({ keys: ["q"], object: filters }), ...omitEmpty({ q: text.trimStart() }) }))
  }

  return (
    <aside aria-label={t("finder")} className={POST_FINDER_CLASSES.BAR}>
      <div className={POST_FINDER_CLASSES.PANEL}>
        <div className="flex shrink-0 items-center gap-2">
          <PostFinderSearch onChange={isIndex ? searchFor : setTyped} onSubmit={searchFor} value={query} />
          <PostFinderFiltersSheet
            onShowResults={() => {
              searchFor(query)
            }}
            query={query}
          />
        </div>
        <PostFinderActiveFilters />
        <div className={POST_FINDER_CLASSES.BODY}>
          <PostFinderSortOptions />
          <PostFinderTopicPreview />
          <PostFinderIndex query={query} />
        </div>
      </div>
    </aside>
  )
}
