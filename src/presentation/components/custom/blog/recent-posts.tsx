import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"

import { RecentPostsList } from "~/src/presentation/components/custom/blog/recent-posts-list"

import { ROUTE_IDS } from "~/src/routes"

const route = getRouteApi(ROUTE_IDS.BLOG.INDEX)

export const RecentPosts = (): JSX.Element | undefined => {
  const { latest } = route.useLoaderData()

  if (latest.length === 0) {
    return
  }

  return (
    <div className="grid gap-x-12 gap-y-14 md:grid-cols-2">
      <RecentPostsList list="latest" />
      <RecentPostsList list="updated" />
    </div>
  )
}
