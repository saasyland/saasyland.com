import type { JSX } from "react"

import { ArrowRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

import type { BlogPostCard } from "~/src/integrations/fumadocs/fumadocs.blog"

import { PostCover } from "~/src/presentation/components/custom/blog/post-cover"
import { NoteFacts } from "~/src/presentation/components/custom/landing-page/components/note-facts"
import { NoteTitleLink } from "~/src/presentation/components/custom/landing-page/components/note-title-link"

export const LeadNote = ({ post }: { readonly post: BlogPostCard }): JSX.Element => {
  const t = useTranslations("pages.landing.notes")

  return (
    <article className="group relative isolate flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card transition-[border-color,translate,box-shadow] duration-300 ease-exp hover:border-ring/40 hover:shadow-[0_24px_48px_-24px_oklch(0_0_0/0.7)] motion-safe:hover:-translate-y-0.5">
      <div className="overflow-hidden border-b border-border">
        <PostCover
          alt={post.imageAlt}
          className="w-full transition-transform duration-700 ease-exp motion-safe:group-hover:scale-103"
          image={post.image}
          imageSrcSet={post.imageSrcSet}
          sizes="(min-width: 80rem) 43rem, (min-width: 64rem) 40rem, (min-width: 48rem) calc(100vw - 5.75rem), calc(100vw - 3.75rem)"
        />
      </div>
      <div className="flex flex-1 flex-col p-7 md:p-9">
        <NoteFacts post={post} />
        <h3 className="mt-4 text-headline-support text-balance text-foreground">
          <NoteTitleLink post={post} />
        </h3>
        {typeof post.summary === "string" && (
          <p className="mt-4 line-clamp-3 max-w-[60ch] text-body text-pretty text-muted-foreground">{post.summary}</p>
        )}
        <span aria-hidden className="mt-auto inline-flex items-center gap-2 pt-8 text-body-sm font-medium text-foreground">
          {t("read")}
          <ArrowRight className="size-4 transition-transform duration-300 ease-exp motion-safe:group-hover:translate-x-1" />
        </span>
      </div>
    </article>
  )
}
