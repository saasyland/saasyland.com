import type { ComponentProps, JSX } from "react"

import type { BlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"

import { BLOG_COVER } from "~/src/data/blog"

import { cn } from "~/src/lib/cn"

interface PostCoverProps extends Pick<BlogPostSummary, "image">, Pick<ComponentProps<"img">, "alt" | "className"> {
  readonly isPriority?: boolean
}

export const PostCover = ({ alt, className, image = "", isPriority = false }: PostCoverProps): JSX.Element => {
  if (image.length === 0) {
    return (
      <div
        aria-hidden
        className={cn("aspect-[2.4/1] bg-radial-[at_50%_100%] from-ring/25 via-card via-60% to-background", className)}
        data-slot="post-cover"
      />
    )
  }

  return (
    <img
      alt={alt}
      aria-hidden
      className={cn("aspect-[2.4/1] object-cover", className)}
      data-slot="post-cover"
      decoding="async"
      fetchPriority={isPriority ? "high" : "auto"}
      height={BLOG_COVER.HEIGHT}
      loading={isPriority ? "eager" : "lazy"}
      src={image}
      width={BLOG_COVER.WIDTH}
    />
  )
}
