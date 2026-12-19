import type { JSX } from "react"

import { SearchIcon, X } from "lucide-react"
import { SearchField } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import type { BlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"

import { useBlogView } from "~/src/hooks/use-blog-view"
import { useSearchDraft } from "~/src/hooks/use-search-draft"

import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "~/src/presentation/components/shadcn/input-group"

import { PostFinderActiveFilters } from "~/src/presentation/components/custom/blog/post-finder-active-filters"
import { PostFinderFiltersSheet } from "~/src/presentation/components/custom/blog/post-finder-filters-sheet"
import { PostFinderIndex } from "~/src/presentation/components/custom/blog/post-finder-index"
import { BLOG_FINDER_CLASSES } from "~/src/presentation/components/custom/blog/post-finder-pending"
import { PostFinderSortOptions } from "~/src/presentation/components/custom/blog/post-finder-sort-options"
import { PostFinderTopicPreview } from "~/src/presentation/components/custom/blog/post-finder-topic-preview"

export const PostFinder = ({ posts }: { readonly posts: readonly BlogPostSummary[] }): JSX.Element => {
  const t = useTranslations("pages.blog.archive")

  const { isIndex, update, view } = useBlogView()
  const { draft, setDraft } = useSearchDraft(view.q)

  const searchFor = (value: string): void => {
    if (value.trim().length === 0) {
      update({ q: undefined })

      return
    }

    update({ q: value })
  }

  return (
    <aside aria-label={t("finder")} className={BLOG_FINDER_CLASSES.BAR}>
      <div className={BLOG_FINDER_CLASSES.PANEL}>
        <div className="flex shrink-0 items-center gap-2">
          <SearchField
            aria-label={t("search")}
            className="min-w-0 flex-1"
            onChange={(value) => {
              setDraft(value)
              if (isIndex) {
                searchFor(value)
              }
            }}
            onSubmit={searchFor}
            value={draft}
          >
            <InputGroup className="h-10 bg-card/60 dark:bg-card/60">
              <InputGroupAddon>
                <SearchIcon aria-hidden className="size-4" />
              </InputGroupAddon>
              <InputGroupInput className="text-body-sm [&::-webkit-search-cancel-button]:hidden" placeholder={t("search")} />
              {draft.length > 0 && (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton aria-label={t("clearSearch")} size="icon-xs">
                    <X aria-hidden />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>
          </SearchField>
          <PostFinderFiltersSheet
            onShowResults={() => {
              searchFor(draft)
            }}
            posts={posts}
            query={draft}
          />
        </div>
        <PostFinderActiveFilters />
        <div className={BLOG_FINDER_CLASSES.BODY}>
          <PostFinderSortOptions />
          <PostFinderTopicPreview posts={posts} />
          <PostFinderIndex posts={posts} query={draft} />
        </div>
      </div>
    </aside>
  )
}
