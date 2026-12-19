import type { JSX } from "react"

import { SlidersHorizontal } from "lucide-react"
import { useTranslations } from "use-intl/react"

import type { BlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"

import { useBlogMatches } from "~/src/hooks/use-blog-matches"
import { useBlogView } from "~/src/hooks/use-blog-view"

import { BLOG_SORT } from "~/src/data/blog"
import { POST_FINDER_CLASSES } from "~/src/presentation/theme/blog"

import { cn } from "~/src/lib/cn"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Sheet, SheetClose, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "~/src/presentation/components/shadcn/sheet"

import { PostFinderSortOptions } from "~/src/presentation/components/custom/blog/post-finder-sort-options"
import { PostFinderTopicOptions } from "~/src/presentation/components/custom/blog/post-finder-topic-options"

interface PostFinderFiltersSheetProps {
  readonly onShowResults: () => void
  readonly posts: readonly BlogPostSummary[]
  readonly query: string
}

export const PostFinderFiltersSheet = ({ onShowResults, posts, query }: PostFinderFiltersSheetProps): JSX.Element => {
  const t = useTranslations("pages.blog.archive")

  const { clear, view } = useBlogView()
  const { isFiltered, matches } = useBlogMatches({ posts, query })

  const active = Number(view.tag !== undefined) + Number(view.sort !== BLOG_SORT.NEWEST)

  return (
    <SheetTrigger>
      <Button
        className={cn(
          "h-10 cursor-pointer gap-2 px-3.5 text-body-sm lg:hidden",
          POST_FINDER_CLASSES.FOCUS,
          "data-focus-visible:outline-offset-2",
        )}
        variant="outline"
      >
        <SlidersHorizontal aria-hidden />
        {t("filters")}
        {active > 0 && (
          <>
            <span
              aria-hidden
              className="inline-flex min-w-5 justify-center rounded-full bg-ring/15 px-1.5 text-spec text-foreground tabular-nums"
            >
              {active}
            </span>
            <span className="sr-only">{t("activeCount", { count: active })}</span>
          </>
        )}
      </Button>
      <Sheet className="max-h-[85dvh] gap-0 rounded-t-lg text-foreground md:mx-auto md:max-w-xl" side="bottom">
        <SheetHeader className="border-b border-border px-6 pt-5 pb-4">
          <SheetTitle className="text-title">{t("filters")}</SheetTitle>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-8 overflow-y-auto overscroll-contain px-6 py-6">
          <PostFinderSortOptions />
          <PostFinderTopicOptions posts={posts} />
        </div>
        <SheetFooter className="flex-row gap-3 border-t border-border px-6 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button className="h-11 flex-1 cursor-pointer" isDisabled={!isFiltered && active === 0} onPress={clear} variant="outline">
            {t("clearAll")}
          </Button>
          <SheetClose className="h-11 flex-[2] cursor-pointer" onPress={onShowResults} variant="default">
            {t("showResults", { count: matches.length })}
          </SheetClose>
        </SheetFooter>
      </Sheet>
    </SheetTrigger>
  )
}
