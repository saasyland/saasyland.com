import { RouterProvider, createRootRoute } from "@tanstack/react-router"
import { act, render, screen } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { BLOG } from "~/src/modules/_core/constants/blog"

import { createTestRouter } from "~/src/lib/testing/render/render"
import { TestMessages } from "~/src/lib/testing/render/test-messages"

import { AuthorPhoto } from "~/src/presentation/components/custom/blog/author-photo"

describe("the author of a blog page", () => {
  it("introduces the blog's own author on a page that names none", async () => {
    const router = createTestRouter({ routeTree: createRootRoute({ component: () => <AuthorPhoto sizes="48px" /> }) })
    render(<RouterProvider InnerWrap={TestMessages} router={router} />)
    await act(() => router.load())

    expect(screen.getByRole("img", { name: BLOG.AUTHORS[BLOG.DEFAULT_AUTHOR].name })).toBeVisible()
  })
})
