import { Suspense } from "react"

import { screen } from "@testing-library/react"
import { expect, it } from "vite-plus/test"

import { renderWithRouter } from "~/src/platform/testing/lib/render"

import { preloadBlogContent } from "~/src/lib/blog-content"

import { BlogContent } from "~/src/presentation/components/custom/blog/blog-content"

it("renders blog MDX through the shared component map", async () => {
  await preloadBlogContent("post.mdx")
  renderWithRouter({
    ui: (
      <Suspense>
        <BlogContent path="post.mdx" />
      </Suspense>
    ),
  })
  expect(await screen.findByText("Compiled MDX body")).toBeInTheDocument()
})
