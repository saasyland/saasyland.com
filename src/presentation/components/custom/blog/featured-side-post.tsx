import type { JSX } from "react"

import { Link } from "@tanstack/react-router"

import { type BlogPostSummary, isRevised } from "~/src/integrations/fumadocs/fumadocs.blog"

import { blogPostLink } from "~/src/lib/blog-link"
import { cn } from "~/src/lib/cn"

import { POST_CARD_CLASSES } from "~/src/presentation/components/custom/blog/post-card-styles"
import { PostCover } from "~/src/presentation/components/custom/blog/post-cover"
import { PostDate } from "~/src/presentation/components/custom/blog/post-date"
import { PostFacts } from "~/src/presentation/components/custom/blog/post-facts"
import { PostSummary } from "~/src/presentation/components/custom/blog/post-summary"
import { PostTags } from "~/src/presentation/components/custom/blog/post-tags"

export const FeaturedSidePost = ({ post }: { readonly post: BlogPostSummary }): JSX.Element => (
  <article className={cn(POST_CARD_CLASSES.CARD, "h-full flex-col")}>
    <div className="relative overflow-hidden border-b border-border">
      <PostCover alt={post.imageAlt} className={POST_CARD_CLASSES.COVER} image={post.image} />
    </div>
    <div className="flex flex-1 flex-col p-6 md:p-8">
      <PostFacts readingTimeMinutes={post.readingTimeMinutes}>
        <PostDate isUpdated={isRevised(post)} post={post} />
      </PostFacts>
      <h3 className="mt-4 text-title text-balance text-foreground md:text-lead md:font-semibold">
        <Link className={POST_CARD_CLASSES.TITLE_LINK} {...blogPostLink(post.url)}>
          {post.title}
        </Link>
      </h3>
      <PostSummary className="mt-3 line-clamp-3 text-body-sm" post={post} />
      <PostTags className="mt-auto pt-6" tags={post.tags} />
    </div>
  </article>
)
