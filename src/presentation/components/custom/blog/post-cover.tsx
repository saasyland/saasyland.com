import type { ComponentProps, JSX } from "react"

import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"
import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { BLOG } from "~/src/modules/_core/constants/blog"

interface PostCoverProps
  extends Pick<Fumadocs["blogPostCard"], "image" | "imageSrcSet">, Pick<ComponentProps<"img">, "alt" | "className" | "sizes"> {
  readonly isPriority?: boolean
}

export const PostCover = ({ alt, className, image, imageSrcSet, isPriority = false, sizes }: PostCoverProps): JSX.Element => {
  if (image) {
    return (
      <img
        alt={alt}
        aria-hidden
        className={cn("aspect-[2.4/1] object-cover", className)}
        data-slot="post-cover"
        decoding="async"
        fetchPriority={isPriority ? "high" : "auto"}
        height={BLOG.COVER.HEIGHT}
        loading={isPriority ? "eager" : "lazy"}
        sizes={sizes}
        src={image}
        srcSet={imageSrcSet}
        width={BLOG.COVER.WIDTH}
      />
    )
  }

  return (
    <div
      aria-hidden
      className={cn("aspect-[2.4/1] bg-radial-[at_50%_100%] from-ring/25 via-card via-60% to-background", className)}
      data-slot="post-cover"
    />
  )
}
