import { type JSX, useId } from "react"

import { useTranslations } from "use-intl/react"

import { useBlogView } from "~/src/hooks/use-blog-view"

import { BLOG_SORTS } from "~/src/data/blog"
import { POST_FINDER_CLASSES } from "~/src/presentation/theme/blog"

import { ToggleGroup, ToggleGroupItem } from "~/src/presentation/components/shadcn/toggle-group"

export const PostFinderSortOptions = (): JSX.Element => {
  const t = useTranslations("pages.blog.archive")
  const labelId = useId()

  const { update, view } = useBlogView()

  return (
    <div className="shrink-0">
      <p className={POST_FINDER_CLASSES.LABEL} id={labelId}>
        {t("sort")}
      </p>
      <ToggleGroup
        aria-labelledby={labelId}
        className="mt-3 w-full gap-0"
        disallowEmptySelection
        onSelectionChange={(keys) => {
          for (const sort of BLOG_SORTS) {
            if (keys.has(sort)) {
              update({ sort })
            }
          }
        }}
        orientation="vertical"
        selectedKeys={[view.sort]}
        selectionMode="single"
      >
        {BLOG_SORTS.map((sort) => (
          <ToggleGroupItem className={POST_FINDER_CLASSES.OPTION} id={sort} key={sort}>
            {t(`sorts.${sort}`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}
