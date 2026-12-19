import { RouterContextProvider } from "@tanstack/react-router"
import { renderHook } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { GUIDE, MINIMAL, RELATED, createBlogRouter } from "~/src/routes/__test__/fixtures/blog-router"

import { useBlogPosts } from "~/src/hooks/use-blog-posts"

const POSTS = [GUIDE, RELATED, MINIMAL]

const postsAt = async (path: string) => {
  const router = createBlogRouter({ archive: {}, author: {}, index: {}, locale: "en-US", path, post: GUIDE, posts: POSTS, rail: [] })
  await router.load()

  return renderHook(() => useBlogPosts(), {
    wrapper: ({ children }) => <RouterContextProvider router={router}>{children}</RouterContextProvider>,
  }).result.current
}

describe("the posts of the blog's lists", () => {
  it.each(["/blog", "/blog/page/2"])("reads every post that the page at %s loaded", async (path) => {
    await expect(postsAt(path)).resolves.toStrictEqual(POSTS)
  })

  it("is empty on a page that lists no posts", async () => {
    await expect(postsAt(GUIDE.url)).resolves.toStrictEqual([])
  })
})
