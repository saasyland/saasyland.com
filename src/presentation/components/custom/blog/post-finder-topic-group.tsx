import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { useBlogView } from "~/src/hooks/use-blog-view"

import type { BlogTag } from "~/src/data/blog"

import { omit } from "~/src/lib/omit"

import { ToggleGroup } from "~/src/presentation/components/shadcn/toggle-group"

import { PostFinderCount } from "~/src/presentation/components/custom/blog/post-finder-count"
import { PostFinderOption } from "~/src/presentation/components/custom/blog/post-finder-option"

const ALL_TOPICS = "all"

interface PostFinderTopicGroupProps extends Pick<ComponentProps<typeof ToggleGroup>, "aria-labelledby"> {
  readonly onPick?: () => void
  readonly topics: readonly (readonly [BlogTag, number])[]
  readonly total: number
}

export const PostFinderTopicGroup = ({ onPick, topics, total, ...props }: PostFinderTopicGroupProps): JSX.Element => {
  const t = useTranslations("pages.blog")

  const { filters, show } = useBlogView()

  const pick = (next: typeof filters): void => {
    show(next)
    onPick?.()
  }

  return (
    <ToggleGroup
      className="mt-3 w-full gap-0"
      orientation="vertical"
      selectedKeys={[filters.tag ?? ALL_TOPICS]}
      selectionMode="single"
      {...props}
    >
      <PostFinderOption
        id={ALL_TOPICS}
        onPress={() => {
          pick(omit({ keys: ["tag"], object: filters }))
        }}
      >
        {t("archive.allTopics")}
        <PostFinderCount>{total}</PostFinderCount>
      </PostFinderOption>
      {topics.map(([tag, count]) => (
        <PostFinderOption
          aria-label={t("archive.topic", { count, topic: t(`tags.${tag}`) })}
          id={tag}
          key={tag}
          onPress={() => {
            pick({ ...filters, tag })
          }}
        >
          {t(`tags.${tag}`)}
          <PostFinderCount>{count}</PostFinderCount>
        </PostFinderOption>
      ))}
    </ToggleGroup>
  )
}
