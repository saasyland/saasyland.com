import { type JSX, useId } from "react"

import { ChevronRight } from "lucide-react"
import { Dialog } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { useBlogPosts } from "~/src/hooks/use-blog-posts"
import { useBlogView } from "~/src/hooks/use-blog-view"

import { BLOG_FINDER_TOPICS } from "~/src/data/blog"

import { countBlogTags } from "~/src/lib/blog-archive"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Popover, PopoverTrigger } from "~/src/presentation/components/shadcn/popover"

import { PostFinderLabel } from "~/src/presentation/components/custom/blog/post-finder-label"
import { POST_FINDER_CLASSES } from "~/src/presentation/components/custom/blog/post-finder-styles"
import { PostFinderTopicGroup } from "~/src/presentation/components/custom/blog/post-finder-topic-group"

export const PostFinderTopicPreview = (): JSX.Element => {
  const t = useTranslations("pages.blog.archive")
  const labelId = useId()
  const allLabelId = useId()
  const posts = useBlogPosts()

  const { filters } = useBlogView()

  const topics = countBlogTags(posts)
  const chosen = topics.filter(([tag], index) => index >= BLOG_FINDER_TOPICS && tag === filters.tag)
  const shown = [...topics.slice(0, BLOG_FINDER_TOPICS - chosen.length), ...chosen]

  return (
    <div className="shrink-0">
      <PostFinderLabel id={labelId}>{t("topics")}</PostFinderLabel>
      <PostFinderTopicGroup aria-labelledby={labelId} topics={shown} total={posts.length} />
      {topics.length > BLOG_FINDER_TOPICS && (
        <PopoverTrigger>
          <Button className={POST_FINDER_CLASSES.OPTION} variant="ghost">
            {t("moreTopics", { count: topics.length })}
            <ChevronRight aria-hidden className="text-muted-foreground" />
          </Button>
          <Popover className="w-64 p-0" placement="right top">
            <Dialog aria-labelledby={allLabelId} className="custom-scrollbar min-h-0 overflow-y-auto overscroll-contain p-4 outline-hidden">
              {({ close }) => (
                <>
                  <PostFinderLabel id={allLabelId}>{t("topics")}</PostFinderLabel>
                  <PostFinderTopicGroup aria-labelledby={allLabelId} onPick={close} topics={topics} total={posts.length} />
                </>
              )}
            </Dialog>
          </Popover>
        </PopoverTrigger>
      )}
    </div>
  )
}
