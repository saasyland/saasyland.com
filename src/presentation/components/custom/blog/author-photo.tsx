import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { AUTHOR_IMAGE_SIZE, BLOG_AUTHORS, type BlogAuthor } from "~/src/data/blog"

import { authorPhotoSrcSet } from "~/src/lib/blog/author-photo"

interface AuthorPhotoProps
  extends Pick<ComponentProps<"img">, "aria-hidden" | "className">, Required<Pick<ComponentProps<"img">, "sizes">> {
  readonly author: BlogAuthor
  readonly isPriority?: boolean
}

export const AuthorPhoto = ({ "aria-hidden": ariaHidden, author, className, isPriority = false, sizes }: AuthorPhotoProps): JSX.Element => {
  const { image, name } = BLOG_AUTHORS[author]

  return (
    <img
      alt={name}
      aria-hidden={ariaHidden}
      className={cn("shrink-0 rounded-full border border-border bg-muted object-cover", className)}
      decoding="async"
      fetchPriority={isPriority ? "high" : "auto"}
      height={AUTHOR_IMAGE_SIZE}
      loading={isPriority ? "eager" : "lazy"}
      sizes={sizes}
      src={image}
      srcSet={authorPhotoSrcSet(image)}
      width={AUTHOR_IMAGE_SIZE}
    />
  )
}
