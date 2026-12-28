import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { BLOG } from "~/src/modules/_core/constants/blog"
import type { Blog } from "~/src/modules/_core/types/blog"

import { useBlogView } from "~/src/hooks/blog/use-blog-view"

import { ToggleGroup } from "~/src/presentation/components/shadcn/toggle-group"

import { PostFinderCount } from "~/src/presentation/components/custom/blog/post-finder-count"
import { PostFinderOption } from "~/src/presentation/components/custom/blog/post-finder-option"

const ALL_TOPICS = "all"

interface PostFinderTopicGroupProps extends Pick<ComponentProps<typeof ToggleGroup>, "aria-labelledby"> {
  readonly onPick?: () => void
  readonly topics: readonly (readonly [Blog["tag"], number])[]
  readonly total: number
}

export const PostFinderTopicGroup = ({ onPick, topics, total, ...props }: PostFinderTopicGroupProps): JSX.Element => {
  const t = useTranslations("pages.blog")

  const { filters, show } = useBlogView()

  return (
    <ToggleGroup
      className="mt-3 w-full gap-0"
      disallowEmptySelection
      onSelectionChange={(keys) => {
        show({ ...filters, tag: BLOG.TAGS.find((tag) => keys.has(tag)) })
        onPick?.()
      }}
      orientation="vertical"
      selectedKeys={[filters.tag ?? ALL_TOPICS]}
      selectionMode="single"
      {...props}
    >
      <PostFinderOption id={ALL_TOPICS}>
        {t("archive.allTopics")}
        <PostFinderCount>{total}</PostFinderCount>
      </PostFinderOption>
      {topics.map(([tag, count]) => (
        <PostFinderOption aria-label={t("archive.topic", { count, topic: t(`tags.${tag}`) })} id={tag} key={tag}>
          {t(`tags.${tag}`)}
          <PostFinderCount>{count}</PostFinderCount>
        </PostFinderOption>
      ))}
    </ToggleGroup>
  )
}
