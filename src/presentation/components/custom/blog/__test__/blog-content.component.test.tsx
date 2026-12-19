import { Suspense } from "react"

import { screen } from "@testing-library/react"
import { expect, it } from "vite-plus/test"

import { renderWithRouter } from "~/src/platform/testing/lib/render"

import { blogContent } from "~/src/presentation/components/custom/blog/blog-content"

const BlogContent = () => blogContent.useContent("post.mdx")

it("renders blog MDX through the shared component map", async () => {
  await blogContent.preload("post.mdx")
  renderWithRouter({
    ui: (
      <Suspense>
        <BlogContent />
      </Suspense>
    ),
  })
  expect(await screen.findByText("Compiled MDX body")).toBeInTheDocument()
})

it("refuses a post that no compiled blog file has", () => {
  expect(() => blogContent.preload("missing.mdx")).toThrow("No compiled blog post at missing.mdx")
})
