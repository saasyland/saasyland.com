import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { BLOG } from "~/src/modules/_core/constants/blog"

import { useBlogView } from "~/src/hooks/blog/use-blog-view"

import { omit } from "~/src/lib/collections/omit"

import { Button } from "~/src/presentation/components/shadcn/button"

import { PostFinderChip } from "~/src/presentation/components/custom/blog/post-finder-chip"

import { POST_FINDER_CLASSES } from "~/src/presentation/styles/classes/blog"

export const PostFinderActiveFilters = (): JSX.Element | undefined => {
  const t = useTranslations("pages.blog")

  const { activeFilters, clear, filters, show } = useBlogView()

  if (activeFilters === 0) {
    return
  }

  const { tag } = filters

  return (
    <fieldset aria-label={t("archive.activeFilters")} className="mt-3 min-w-0" data-active-filters>
      <div className="-mx-6 flex scrollbar-none items-center gap-2 overflow-x-auto px-6 md:-mx-10 md:px-10 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
        {tag && (
          <PostFinderChip
            name={t(`tags.${tag}`)}
            onPress={() => {
              void show(omit({ keys: ["tag"], object: filters }))
            }}
          />
        )}
        {filters.sort !== BLOG.SORT.NEWEST && (
          <PostFinderChip
            name={t(`archive.sorts.${filters.sort}`)}
            onPress={() => {
              void show({ ...filters, sort: BLOG.SORT.NEWEST })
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
