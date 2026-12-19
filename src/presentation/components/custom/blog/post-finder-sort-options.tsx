import { type JSX, useId } from "react"

import { useTranslations } from "use-intl/react"

import { useBlogView } from "~/src/hooks/use-blog-view"

import { BLOG_SORTS } from "~/src/data/blog"

import { ToggleGroup } from "~/src/presentation/components/shadcn/toggle-group"

import { PostFinderLabel } from "~/src/presentation/components/custom/blog/post-finder-label"
import { PostFinderOption } from "~/src/presentation/components/custom/blog/post-finder-option"

export const PostFinderSortOptions = (): JSX.Element => {
  const t = useTranslations("pages.blog.archive")
  const labelId = useId()

  const { filters, show } = useBlogView()

  return (
    <div className="shrink-0">
      <PostFinderLabel id={labelId}>{t("sort")}</PostFinderLabel>
      <ToggleGroup
        aria-labelledby={labelId}
        className="mt-3 w-full gap-0"
        disallowEmptySelection
        onSelectionChange={(keys) => {
          for (const sort of BLOG_SORTS) {
            if (keys.has(sort)) {
              show({ ...filters, sort })
            }
          }
        }}
        orientation="vertical"
        selectedKeys={[filters.sort]}
        selectionMode="single"
      >
        {BLOG_SORTS.map((sort) => (
          <PostFinderOption id={sort} key={sort}>
            {t(`sorts.${sort}`)}
          </PostFinderOption>
        ))}
      </ToggleGroup>
    </div>
  )
}
