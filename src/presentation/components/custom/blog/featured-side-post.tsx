import type { JSX } from "react"

import { Link } from "@tanstack/react-router"

import { isRevised } from "~/src/integrations/fumadocs/fumadocs.blog"
import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"
import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { blogPostLink } from "~/src/lib/blog/blog-link"

import { PostCover } from "~/src/presentation/components/custom/blog/post-cover"
import { PostDate } from "~/src/presentation/components/custom/blog/post-date"
import { PostFacts } from "~/src/presentation/components/custom/blog/post-facts"
import { PostSummary } from "~/src/presentation/components/custom/blog/post-summary"
import { PostTags } from "~/src/presentation/components/custom/blog/post-tags"

import { POST_CARD_CLASSES } from "~/src/presentation/styles/classes/blog"

export const FeaturedSidePost = ({ post }: { readonly post: Fumadocs["blogPostCard"] }): JSX.Element => (
  <article className={cn(POST_CARD_CLASSES.CARD, "h-full flex-col")}>
    <div className="relative overflow-hidden border-b border-border">
      <PostCover
        alt={post.imageAlt}
        className={POST_CARD_CLASSES.COVER}
        image={post.image}
        imageSrcSet={post.imageSrcSet}
        sizes="(min-width: 80rem) 28.75rem, (min-width: 64rem) calc(50vw - 12.625rem), (min-width: 48rem) calc(50vw - 3.625rem), calc(100vw - 3.75rem)"
      />
    </div>
    <div className="flex flex-1 flex-col p-6 md:p-8">
      <PostFacts post={post}>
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
