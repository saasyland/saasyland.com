import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { FeaturedLeadPost } from "~/src/presentation/components/custom/blog/featured-lead-post"
import { FeaturedSidePost } from "~/src/presentation/components/custom/blog/featured-side-post"

import { ROUTE_IDS } from "~/src/routes"

const route = getRouteApi(ROUTE_IDS.BLOG.INDEX)

export const FeaturedPosts = (): JSX.Element | undefined => {
  const t = useTranslations("pages.blog.index")

  const { featured } = route.useLoaderData()
  const [lead, ...others] = featured

  if (lead) {
    return (
      <section aria-labelledby="featured-posts">
        <h2 className="text-headline-support text-balance text-foreground" id="featured-posts">
          {t("featured")}
        </h2>
        <div className="mt-6">
          <FeaturedLeadPost post={lead} />
        </div>
        {others.length > 0 && (
          <ul className="mt-6 grid gap-6 md:grid-cols-2">
            {others.map((post) => (
              <li key={post.url}>
                <FeaturedSidePost post={post} />
              </li>
            ))}
          </ul>
        )}
      </section>
    )
  }
}
