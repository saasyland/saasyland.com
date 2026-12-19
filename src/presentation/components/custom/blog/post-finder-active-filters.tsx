import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { useBlogView } from "~/src/hooks/use-blog-view"

import { BLOG_SORT, BLOG_TAGS } from "~/src/data/blog"
import { POST_FINDER_CLASSES } from "~/src/presentation/theme/blog"

import { cn } from "~/src/lib/cn"
import { omit } from "~/src/lib/omit"

import { Button } from "~/src/presentation/components/shadcn/button"

import { PostFinderChip } from "~/src/presentation/components/custom/blog/post-finder-chip"

export const PostFinderActiveFilters = (): JSX.Element | undefined => {
  const t = useTranslations("pages.blog")

  const { activeFilters, clear, filters, show } = useBlogView()

  if (activeFilters === 0) {
    return
  }

  return (
    <fieldset aria-label={t("archive.activeFilters")} className="mt-3 min-w-0" data-active-filters>
      <div className="-mx-6 flex [scrollbar-width:none] items-center gap-2 overflow-x-auto px-6 md:-mx-10 md:px-10 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
        {BLOG_TAGS.filter((tag) => tag === filters.tag).map((tag) => (
          <PostFinderChip
            key={tag}
            name={t(`tags.${tag}`)}
            onRemove={() => {
              show(omit({ keys: ["tag"], object: filters }))
            }}
          />
        ))}
        {filters.sort !== BLOG_SORT.NEWEST && (
          <PostFinderChip
            name={t(`archive.sorts.${filters.sort}`)}
            onRemove={() => {
              show({ ...filters, sort: BLOG_SORT.NEWEST })
            }}
          />
        )}
        <Button
          className={cn(
            "h-7 shrink-0 cursor-pointer px-2 text-body-sm font-normal text-muted-foreground hover:text-foreground",
            POST_FINDER_CLASSES.FOCUS,
          )}
          onPress={clear}
          size="sm"
          variant="ghost"
        >
          {t("archive.clearAll")}
        </Button>
      </div>
    </fieldset>
  )
}
