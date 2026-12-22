import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { controlTimers, passTime } from "~/src/platform/testing/lib/clock"
import { fill } from "~/src/platform/testing/lib/fill"
import { present } from "~/src/platform/testing/lib/present"
import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"
import { busyMarkup, markupOf } from "~/src/platform/testing/lib/skeleton"

import { DATA_GRID_TYPING_DELAY_MS } from "~/src/integrations/tanstack-table/table.features"
import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { Route as BlogRoute } from "~/src/routes/admin.blog.index"

import { type BlogPostRow, blogPostsQuery } from "~/src/lib/blog-posts"
import { downloadFile } from "~/src/lib/download"

import { adminQueryClient, renderAdminPage } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { AdminPending } from "~/src/presentation/components/custom/admin/admin-pending"
import { AdminBlogPending } from "~/src/presentation/components/custom/admin/blog/admin-blog-pending"
import { AdminPostEditorPending } from "~/src/presentation/components/custom/admin/blog/admin-post-editor-pending"

import gridMessages from "~/messages/en-US/components.custom.data-grid.json"
import locales from "~/messages/en-US/locales.json"
import labels from "~/messages/en-US/pages.admin.blog.json"
import { routeTree } from "~/src/routeTree.gen"

vi.mock(import("~/src/lib/download"), { spy: true })

const { headers } = labels.table

const BYTE_ORDER_MARK = "\uFEFF"

const PRICING: BlogPostRow = {
  date: new Date("2026-11-02"),
  id: "pricing",
  locales: ["en-US", "de-DE", "pl-PL"],
  title: { "de-DE": "Preise", "en-US": "Pricing", "pl-PL": "Ceny" },
  updated: new Date("2026-11-20"),
}

const LAUNCH: BlogPostRow = {
  date: new Date("2026-10-01"),
  id: "launch",
  locales: ["en-US"],
  title: { "en-US": "Launch notes" },
  updated: undefined,
}

const renderBlog = (posts: readonly BlogPostRow[] = [PRICING, LAUNCH]) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(blogPostsQuery.queryKey, [...posts])

  return renderAdminPage({ Page: BlogRoute.options.component, path: "/admin/blog", queryClient })
}

const rowOf = (title: string): HTMLElement => {
  const row = present(screen.getByText(title, { selector: "span" }).closest("tr"))

  return row
}

const openMenu = async ({
  title,
  user,
}: {
  readonly title: string
  readonly user: ReturnType<typeof userEvent.setup>
}): Promise<HTMLElement> => {
  await user.click(screen.getByRole("button", { name: formattedText({ message: labels.actions.menu, values: { title } }) }))

  return screen.findByRole("menu")
}

beforeEach(() => {
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

afterEach(() => vi.restoreAllMocks())

describe("admin blog", () => {
  it("lists each published post with its title, its address, the languages it is written in and its dates", () => {
    renderBlog()

    expect(screen.getByRole("heading", { level: 1, name: labels.title })).toBeVisible()
    expect(screen.getByRole("button", { name: labels.newPost.open })).toBeVisible()
    expect(rowOf("Pricing")).toHaveTextContent(
      [
        "Pricing",
        "/blog/pricing",
        "en",
        locales["en-US"],
        "de",
        locales["de-DE"],
        "pl",
        locales["pl-PL"],
        "Nov 2, 2026",
        "Nov 20, 2026",
      ].join(""),
    )
    expect(rowOf("Launch notes")).toHaveTextContent(
      ["Launch notes", "/blog/launch", "en", locales["en-US"], "Oct 1, 2026", labels.table.notUpdated].join(""),
    )
  })

  it("names its columns in order, without a selection column", () => {
    renderBlog()

    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toStrictEqual([
      headers.post,
      headers.languages,
      headers.published,
      headers.updated,
      gridMessages.actions.header,
    ])
  })

  it("says when no post is published yet", () => {
    renderBlog([])

    expect(screen.getByText(labels.table.empty)).toBeVisible()
    expect(screen.getByText(labels.table.emptyDescription)).toBeVisible()
  })

  it("narrows the list to the posts whose title matches the search", async () => {
    const user = controlTimers()
    renderBlog()

    await fill({ field: screen.getByRole("searchbox", { name: labels.table.search }), text: "launch", user })
    await passTime(DATA_GRID_TYPING_DELAY_MS)

    expect(screen.getAllByRole("row")).toHaveLength(2)
    expect(rowOf("Launch notes")).toBeVisible()
  })

  it("opens a menu per post that edits it or shows it on the site in a new tab", async () => {
    const user = userEvent.setup()
    renderBlog()

    const menu = await openMenu({ title: "Pricing", user })

    expect(
      within(menu)
        .getAllByRole("menuitem")
        .map((item) => item.textContent),
    ).toStrictEqual([labels.actions.edit, labels.actions.view, labels.actions.copyLink])
    expect(within(menu).getByRole("menuitem", { name: labels.actions.edit })).toHaveAttribute("href", "/admin/blog/pricing")
    expect(within(menu).getByRole("menuitem", { name: labels.actions.view })).toHaveAttribute("href", "/blog/pricing")
    expect(within(menu).getByRole("menuitem", { name: labels.actions.view })).toHaveAttribute("target", "_blank")
  })

  it("copies a post's link and says when the browser refuses", async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValueOnce().mockRejectedValueOnce(new Error("denied"))
    const user = userEvent.setup()
    renderBlog()
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } })

    await user.click(within(await openMenu({ title: "Launch notes", user })).getByRole("menuitem", { name: labels.actions.copyLink }))
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(labels.actions.copied)
    })

    expect(writeText).toHaveBeenCalledWith(new URL("/blog/launch", globalThis.location.origin).href)

    await user.click(within(await openMenu({ title: "Launch notes", user })).getByRole("menuitem", { name: labels.actions.copyLink }))
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(labels.actions.copyFailed)
    })
  })
})

describe("admin blog export", () => {
  it("exports the posts with their title, languages and dates as the table names them", async () => {
    vi.mocked(downloadFile).mockReset().mockReturnValue()
    renderBlog()

    await userEvent.click(screen.getByRole("button", { name: gridMessages.toolbar.export }))

    await waitFor(() => {
      expect(downloadFile).toHaveBeenCalledOnce()
    })

    const [exported] = present(vi.mocked(downloadFile).mock.lastCall)

    expect(exported.content.split("\r\n").slice(0, 3)).toStrictEqual([
      `${BYTE_ORDER_MARK}${[headers.post, headers.languages, headers.published, headers.updated].join(",")}`,
      ["Pricing", "en-US de-DE pl-PL", PRICING.date.toISOString(), "2026-11-20T00:00:00.000Z"].join(","),
      ["Launch notes", "en-US", LAUNCH.date.toISOString(), ""].join(","),
    ])
  })
})

describe("admin blog skeleton", () => {
  it("renders the skeleton of the blog page", () => {
    const page = markupOf(<AdminBlogPending />)
    const { container } = renderWithRouter({ router: createTestRouter({ path: "/admin/blog", routeTree }), ui: <AdminPending /> })

    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    expect(busyMarkup(container)).toBe(page)
  })

  it("renders the skeleton of the post editor", () => {
    const page = markupOf(<AdminPostEditorPending />)
    const { container } = renderWithRouter({ router: createTestRouter({ path: "/admin/blog/notes", routeTree }), ui: <AdminPending /> })

    expect(busyMarkup(container)).toBe(page)
  })
})
