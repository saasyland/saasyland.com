import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { RouterProvider, createRootRoute, createRoute } from "@tanstack/react-router"
import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { preloadBlogContent } from "~/src/integrations/fumadocs/fumadocs.blog-content"

import { createTestRouter } from "~/src/lib/testing/render/render"

import { BlogContent } from "~/src/presentation/components/custom/blog/blog-content"

import { ROUTE_IDS } from "~/src/routes"

const PATH = "post.mdx"

const rootRoute = createRootRoute()

const postRoute = createRoute({
  component: BlogContent,
  getParentRoute: () => rootRoute,
  loader: () => ({ post: { path: PATH } }),
  path: ROUTE_IDS.BLOG.POST,
})

describe(BlogContent, () => {
  it("renders the post that its route loaded through the shared component map", async () => {
    await preloadBlogContent(PATH)
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={createTestRouter({ path: "/_site/_marketing/blog/post", routeTree: rootRoute.addChildren([postRoute]) })} />
      </QueryClientProvider>,
    )

    await expect(screen.findByText("Compiled MDX body")).resolves.toBeInTheDocument()
  })
})
