import type { ComponentProps, JSX } from "react"

import type { BlogPostCard } from "~/src/integrations/fumadocs/fumadocs.blog"
import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { BLOG_COVER } from "~/src/data/blog"

interface PostCoverProps extends Pick<BlogPostCard, "image" | "imageSrcSet">, Pick<ComponentProps<"img">, "alt" | "className" | "sizes"> {
  readonly isPriority?: boolean
}

export const PostCover = ({ alt, className, image = "", imageSrcSet, isPriority = false, sizes }: PostCoverProps): JSX.Element => {
  if (image === "") {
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
      sizes={sizes}
      src={image}
      srcSet={imageSrcSet}
      width={BLOG_COVER.WIDTH}
    />
  )
}
