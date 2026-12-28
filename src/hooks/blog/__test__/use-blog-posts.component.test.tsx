import { RouterProvider, createRootRoute } from "@tanstack/react-router"
import { render } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { postSummary } from "~/src/routes/__test__/data/blog-notes"

import { useBlogPosts } from "~/src/hooks/blog/use-blog-posts"

import { createTestRouter } from "~/src/lib/testing/render/render"

const PostList = () =>
  useBlogPosts()
    .map(({ title }) => title)
    .join(", ")

describe(useBlogPosts, () => {
  it.each([
    {
      page: { posts: [postSummary({ slug: "guide" }), postSummary({ slug: "release" })] },
      shown: "guide, release",
      title: "that lists some",
    },
    { page: {}, shown: "", title: "that lists none" },
  ])("reads the posts of a page $title", async ({ page, shown }) => {
    const routeTree = createRootRoute({ component: PostList, loader: () => page })
    const { container } = render(<RouterProvider router={createTestRouter({ routeTree })} />)

    await expect.poll(() => container.textContent).toBe(shown)
  })
})
