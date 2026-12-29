import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"

import { BLOG } from "~/src/modules/_core/constants/blog"

import { ROUTE_IDS } from "~/src/routes"

const route = getRouteApi(ROUTE_IDS.BLOG.POST)

export const PostImage = (): JSX.Element | undefined => {
  const { image, imageAlt, imageSrcSet } = route.useLoaderData().post

  if (image) {
    return (
      <div className="relative mt-10 aspect-[2.4/1] w-full overflow-hidden rounded-lg border border-border bg-card">
        <img
          alt={imageAlt}
          className="absolute inset-0 h-full w-full object-cover"
          fetchPriority="high"
          height={BLOG.COVER.HEIGHT}
          loading="eager"
          sizes="(min-width: 84.75rem) 79rem, (min-width: 48rem) calc(100vw - 5.75rem), calc(100vw - 3.75rem)"
          src={image}
          srcSet={imageSrcSet}
          width={BLOG.COVER.WIDTH}
        />
      </div>
    )
  }
}
