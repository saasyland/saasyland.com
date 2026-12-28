import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { BLOG } from "~/src/modules/_core/constants/blog"

import { useBlogAuthor } from "~/src/hooks/blog/use-blog-author"

import { authorPhotoSrcSet } from "~/src/lib/blog/author-photo"

interface AuthorPhotoProps
  extends Pick<ComponentProps<"img">, "aria-hidden" | "className">, Required<Pick<ComponentProps<"img">, "sizes">> {
  readonly isPriority?: boolean
}

export const AuthorPhoto = ({ "aria-hidden": ariaHidden, className, isPriority = false, sizes }: AuthorPhotoProps): JSX.Element => {
  const { image, name } = useBlogAuthor()

  return (
    <img
      alt={name}
      aria-hidden={ariaHidden}
      className={cn("shrink-0 rounded-full border border-border bg-muted object-cover", className)}
      decoding="async"
      fetchPriority={isPriority ? "high" : "auto"}
      height={BLOG.AUTHOR_IMAGE.SIZE}
      loading={isPriority ? "eager" : "lazy"}
      sizes={sizes}
      src={image}
      srcSet={authorPhotoSrcSet(image)}
      width={BLOG.AUTHOR_IMAGE.SIZE}
    />
  )
}
