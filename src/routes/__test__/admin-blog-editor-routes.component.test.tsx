import { type QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { Outlet, RouterProvider, createMemoryHistory, createRootRouteWithContext, createRouter } from "@tanstack/react-router"
import { act, render, screen } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { READ_OUTCOME } from "~/src/modules/_core/constants/outcome"

import { Route as PostEditorRoute } from "~/src/routes/admin.blog.$slug"

import { type PostEditorData, postEditorQuery, publishStatusQuery } from "~/src/lib/blog/post-editor"

import { adminMessages, adminQueryClient } from "~/src/presentation/components/custom/admin/__test__/fixtures"

import labels from "~/messages/en-US/pages.admin.blog.json"

vi.mock(import("~/src/presentation/components/custom/admin/blog/post-body-editor"), () => ({
  PostBodyEditor: () => <div />,
}))

const SLUG = "notes"

const renderEditorRoute = async (data: PostEditorData) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(postEditorQuery({ slug: SLUG }).queryKey, data)
  queryClient.setQueryData(publishStatusQuery({ slug: SLUG }).queryKey, {})
  const root = createRootRouteWithContext<{ queryClient: QueryClient }>()({ component: Outlet })
  Object.assign(PostEditorRoute.options, {
    getParentRoute: () => root,
    id: "/admin/blog/$slug",
    loader: () => ({ locale: I18N.DEFAULT_LOCALE, pathname: `/admin/blog/${SLUG}`, title: SLUG }),
    path: "/admin/blog/$slug",
  })
  const router = createRouter({
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [`/admin/blog/${SLUG}`] }),
    routeTree: root.addChildren([PostEditorRoute]),
  })
  render(
    <QueryClientProvider client={queryClient}>
      <IntlProvider formats={I18N.FORMATS} locale={I18N.DEFAULT_LOCALE} messages={adminMessages} timeZone={I18N.DEFAULT_TIMEZONE}>
        <RouterProvider router={router} />
      </IntlProvider>
    </QueryClientProvider>,
  )
  await act(() => router.load())
}

describe("admin blog editor route", () => {
  it("explains that the GitHub App is missing instead of showing the editor", async () => {
    await renderEditorRoute({ outcome: READ_OUTCOME.UNCONFIGURED })

    await expect(screen.findByRole("heading", { level: 1, name: SLUG })).resolves.toBeVisible()
    expect(screen.getByText(labels.editor.unconfigured.title)).toBeVisible()
    expect(screen.queryByRole("button", { name: labels.editor.save })).toBeNull()
  })

  it("opens the post in the editor once the GitHub App is configured", async () => {
    await renderEditorRoute({ files: {}, head: undefined, outcome: READ_OUTCOME.READY, published: {}, pullRequest: undefined })

    await expect(screen.findByRole("heading", { level: 1, name: labels.editor.newTitle })).resolves.toBeVisible()
    expect(screen.getByRole("button", { name: labels.editor.save })).toBeVisible()
  })
})
