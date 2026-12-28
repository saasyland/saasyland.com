import { renderToString } from "react-dom/server"

import { RouterProvider } from "@tanstack/react-router"
import { describe, expect, it, vi } from "vite-plus/test"

import { starCountQuery } from "~/src/integrations/github/github.star-query"

import { STAR_COUNT } from "~/src/modules/_core/constants/star-count"

import { openPage } from "~/src/lib/testing/lib/page"

import { ROUTES } from "~/src/routes"

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex: () => Promise.resolve([]) }))

describe("the star count in the server's page", () => {
  it("leaves an empty star slot in the server's landing page for the edge to fill, and asks GitHub nothing while it renders", async () => {
    vi.spyOn(starCountQuery, "queryFn")
    const router = await openPage({ path: ROUTES.HOME })

    const html = renderToString(<RouterProvider router={router} />)

    expect(html).toContain(`${STAR_COUNT.SLOT}=""`)
    expect(html).not.toMatch(new RegExp(`${STAR_COUNT.SLOT}=""[^>]*>[^<]`, "u"))
    expect(starCountQuery.queryFn).not.toHaveBeenCalled()
    expect(router.options.context.queryClient.getQueryData(starCountQuery.queryKey)).toBeUndefined()
  })
})
