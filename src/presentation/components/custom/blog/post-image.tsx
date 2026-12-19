import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"

import { BLOG_COVER } from "~/src/data/blog"

const route = getRouteApi("/_site/_marketing/blog/$")

export const PostImage = (): JSX.Element | undefined => {
  const { image = "", imageAlt } = route.useLoaderData().post

  if (image.length === 0) {
    return
  }

  return (
    <div className="relative mt-10 aspect-[2.4/1] w-full overflow-hidden rounded-lg border border-border bg-card">
      <img
        alt={imageAlt}
        className="absolute inset-0 h-full w-full object-cover"
        fetchPriority="high"
        height={BLOG_COVER.HEIGHT}
        loading="eager"
        src={image}
        width={BLOG_COVER.WIDTH}
      />
    </div>
  )
}
