import { screen, waitFor } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import type { Blog } from "~/src/modules/_core/types/blog"

import { exportedLines } from "~/src/routes/__test__/fixtures/admin-grid"

import { blogPostsQuery } from "~/src/lib/blog/blog-posts"
import { downloadFile } from "~/src/lib/files/download"
import { controlTimers, passTime } from "~/src/lib/testing/lib/clock"
import { fill } from "~/src/lib/testing/lib/fill"
import { present } from "~/src/lib/testing/lib/present"
import { busyMarkup, markupOf } from "~/src/lib/testing/lib/skeleton"
import { renderPage } from "~/src/lib/testing/render/page"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { AdminPending } from "~/src/presentation/components/custom/admin/admin-pending"
import { AdminBlogPending } from "~/src/presentation/components/custom/admin/blog/admin-blog-pending"
import { AdminPostEditorPending } from "~/src/presentation/components/custom/admin/blog/admin-post-editor-pending"

import gridMessages from "~/messages/en-US/components.custom.data-grid.json"
import locales from "~/messages/en-US/locales.json"
import labels from "~/messages/en-US/pages.admin.blog.json"
import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

vi.mock(import("~/src/lib/files/download"), { spy: true })

const { headers } = labels.table

const PRICING: Blog["postRow"] = {
  date: new Date("2026-11-02"),
  id: "pricing",
  locales: [I18N.SUPPORTED_LOCALE.EN_US, I18N.SUPPORTED_LOCALE.DE_DE, I18N.SUPPORTED_LOCALE.PL_PL],
  title: { [I18N.SUPPORTED_LOCALE.DE_DE]: "Preise", [I18N.SUPPORTED_LOCALE.EN_US]: "Pricing", [I18N.SUPPORTED_LOCALE.PL_PL]: "Ceny" },
  updated: new Date("2026-11-20"),
}

const LAUNCH: Blog["postRow"] = {
  date: new Date("2026-10-01"),
  id: "launch",
  locales: [I18N.SUPPORTED_LOCALE.EN_US],
  title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Launch notes" },
  updated: undefined,
}

const renderBlog = (posts: Blog["postRow"][] = [PRICING, LAUNCH]) =>
  renderPage({
    account: { role: AUTH.ROLE.ADMIN },
    path: ROUTES.ADMIN.BLOG.INDEX,

    seed: (queryClient) => {
      queryClient.setQueryData(blogPostsQuery.queryKey, posts)
    },
  })

const rowOf = (title: string): HTMLElement => present(screen.getByText(title, { selector: "span" }).closest("tr"))

const openMenu = async ({ title, user }: Pick<Awaited<ReturnType<typeof renderBlog>>, "user"> & { readonly title: string }) => {
  await user.click(screen.getByRole("button", { name: formattedText({ message: labels.actions.menu, values: { title } }) }))
  await screen.findByRole("menu")
}

beforeEach(() => {
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

describe("admin blog", () => {
  it("lists each published post with its title, its address, the languages it is written in and its dates", async () => {
    await renderBlog()

    expect(screen.getByRole("heading", { level: 1, name: labels.title })).toBeVisible()
    expect(screen.getByRole("button", { name: labels.newPost.open })).toBeVisible()
    expect(rowOf("Pricing")).toHaveTextContent(
      [
        "Pricing",
        `${ROUTES.BLOG.INDEX}/pricing`,
        "en",
        locales[I18N.SUPPORTED_LOCALE.EN_US],
        "de",
        locales[I18N.SUPPORTED_LOCALE.DE_DE],
        "pl",
        locales[I18N.SUPPORTED_LOCALE.PL_PL],
        "Nov 2, 2026",
        "Nov 20, 2026",
      ].join(""),
    )
    expect(rowOf("Launch notes")).toHaveTextContent(
      [
        "Launch notes",
        `${ROUTES.BLOG.INDEX}/launch`,
        "en",
        locales[I18N.SUPPORTED_LOCALE.EN_US],
        "Oct 1, 2026",
        labels.table.notUpdated,
      ].join(""),
    )
  })

  it("names its columns in order, without a selection column", async () => {
    await renderBlog()

    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toStrictEqual([
      headers.post,
      headers.languages,
      headers.published,
      headers.updated,
      gridMessages.actions.header,
    ])
  })

  it("says when no post is published yet", async () => {
    await renderBlog([])

    expect(screen.getByText(labels.table.empty)).toBeVisible()
    expect(screen.getByText(labels.table.emptyDescription)).toBeVisible()
  })

  it("narrows the list to the posts whose title matches the search", async () => {
    const user = controlTimers()
    await renderBlog()

    await fill({ field: screen.getByRole("searchbox", { name: labels.table.search }), text: "launch", user })
    await passTime(TABLE.TYPING_DELAY_MS)

    expect(screen.getAllByRole("row")).toHaveLength(2)
    expect(rowOf("Launch notes")).toBeVisible()
  })

  it("opens a menu per post that edits it or shows it on the site in a new tab", async () => {
    const { user } = await renderBlog()

    await openMenu({ title: "Pricing", user })

    expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toStrictEqual([
      labels.actions.edit,
      labels.actions.view,
      labels.actions.copyLink,
    ])
    expect(screen.getByRole("menuitem", { name: labels.actions.edit })).toHaveAttribute("href", `${ROUTES.ADMIN.BLOG.INDEX}/pricing`)
    expect(screen.getByRole("menuitem", { name: labels.actions.view })).toHaveAttribute("href", `${ROUTES.BLOG.INDEX}/pricing`)
    expect(screen.getByRole("menuitem", { name: labels.actions.view })).toHaveAttribute("target", "_blank")
  })

  it("copies a post's link and says when the browser refuses", async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValueOnce().mockRejectedValueOnce(new Error("denied"))
    const { user } = await renderBlog()
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } })

    await openMenu({ title: "Launch notes", user })
    await user.click(screen.getByRole("menuitem", { name: labels.actions.copyLink }))
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(labels.actions.copied)
    })

    expect(writeText).toHaveBeenCalledWith(new URL(`${ROUTES.BLOG.INDEX}/launch`, globalThis.location.origin).href)

    await openMenu({ title: "Launch notes", user })
    await user.click(screen.getByRole("menuitem", { name: labels.actions.copyLink }))
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(labels.actions.copyFailed)
    })
  })
})

describe("admin blog export", () => {
  it("exports the posts with their title, languages and dates as the table names them", async () => {
    vi.mocked(downloadFile).mockReturnValue()
    const { user } = await renderBlog()

    await expect(exportedLines(user)).resolves.toStrictEqual([
      [headers.post, headers.languages, headers.published, headers.updated].join(","),
      ["Pricing", "en-US de-DE pl-PL", PRICING.date.toISOString(), "2026-11-20T00:00:00.000Z"].join(","),
      ["Launch notes", I18N.SUPPORTED_LOCALE.EN_US, LAUNCH.date.toISOString(), ""].join(","),
    ])
  })
})

describe("admin blog skeleton", () => {
  it("renders the skeleton of the blog page", () => {
    const page = markupOf(<AdminBlogPending />)
    const { container } = renderWithRouter({ router: createTestRouter({ path: ROUTES.ADMIN.BLOG.INDEX, routeTree }), ui: <AdminPending /> })

    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    expect(busyMarkup(container)).toBe(page)
  })

  it("renders the skeleton of the post editor", () => {
    const page = markupOf(<AdminPostEditorPending />)
    const { container } = renderWithRouter({
      router: createTestRouter({ path: `${ROUTES.ADMIN.BLOG.INDEX}/notes`, routeTree }),
      ui: <AdminPending />,
    })

    expect(busyMarkup(container)).toBe(page)
  })
})
