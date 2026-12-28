import type { JSX } from "react"

import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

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

export const FeaturedLeadPost = ({ post }: { readonly post: Fumadocs["blogPostCard"] }): JSX.Element => {
  const t = useTranslations("pages.blog.index")

  return (
    <article className={cn(POST_CARD_CLASSES.CARD, "flex-col xl:grid xl:grid-cols-[1.3fr_1fr]")}>
      <div className="relative overflow-hidden border-b border-border xl:border-r xl:border-b-0">
        <PostCover
          alt={post.imageAlt}
          className={POST_CARD_CLASSES.COVER}
          image={post.image}
          imageSrcSet={post.imageSrcSet}
          isPriority
          sizes="(min-width: 80rem) 33.25rem, (min-width: 64rem) calc(100vw - 23.75rem), (min-width: 48rem) calc(100vw - 5.75rem), calc(100vw - 3.75rem)"
        />
        <span aria-hidden className="absolute inset-0 hidden bg-linear-to-r from-transparent via-transparent to-card/80 xl:block" />
      </div>
      <div className="flex flex-col p-7 md:p-10">
        <PostFacts post={post}>
          <PostDate isUpdated={isRevised(post)} post={post} />
        </PostFacts>
        <h3 className="mt-5 text-headline-support text-balance text-foreground">
          <Link className={POST_CARD_CLASSES.TITLE_LINK} {...blogPostLink(post.url)}>
            {post.title}
          </Link>
        </h3>
        <PostSummary className="mt-4 line-clamp-4 max-w-[56ch] text-body" post={post} />
        <PostTags className="mt-6" tags={post.tags} />
        <div className="mt-auto pt-8">
          <span aria-hidden className="inline-flex items-center gap-2 text-body-sm font-medium text-foreground">
            {t("read")}
            <ArrowRight className="size-4 transition-transform duration-300 ease-exp motion-safe:group-hover:translate-x-1" />
          </span>
        </div>
      </div>
    </article>
  )
}
