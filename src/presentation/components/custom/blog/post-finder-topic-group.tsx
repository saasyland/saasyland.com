import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { useBlogView } from "~/src/hooks/use-blog-view"

import { BLOG_TAGS, type BlogTag } from "~/src/data/blog"
import { POST_FINDER_CLASSES } from "~/src/presentation/theme/blog"

import { ToggleGroup, ToggleGroupItem } from "~/src/presentation/components/shadcn/toggle-group"

import { PostFinderCount } from "~/src/presentation/components/custom/blog/post-finder-count"

const ALL_TOPICS = "all"

interface PostFinderTopicGroupProps extends Pick<ComponentProps<typeof ToggleGroup>, "aria-labelledby"> {
  readonly onPick?: () => void
  readonly topics: readonly (readonly [BlogTag, number])[]
  readonly total: number
}

export const PostFinderTopicGroup = ({ onPick, topics, total, ...props }: PostFinderTopicGroupProps): JSX.Element => {
  const t = useTranslations("pages.blog")

  const { update, view } = useBlogView()

  return (
    <ToggleGroup
      className="mt-3 w-full gap-0"
      disallowEmptySelection
      onSelectionChange={(keys) => {
        update({ tag: BLOG_TAGS.find((tag) => keys.has(tag)) })
        onPick?.()
      }}
      orientation="vertical"
      selectedKeys={[view.tag ?? ALL_TOPICS]}
      selectionMode="single"
      {...props}
    >
      <ToggleGroupItem className={POST_FINDER_CLASSES.OPTION} id={ALL_TOPICS}>
        {t("archive.allTopics")}
        <PostFinderCount>{total}</PostFinderCount>
      </ToggleGroupItem>
      {topics.map(([tag, count]) => (
        <ToggleGroupItem
          aria-label={t("archive.topic", { count, topic: t(`tags.${tag}`) })}
          className={POST_FINDER_CLASSES.OPTION}
          id={tag}
          key={tag}
        >
          {t(`tags.${tag}`)}
          <PostFinderCount>{count}</PostFinderCount>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
