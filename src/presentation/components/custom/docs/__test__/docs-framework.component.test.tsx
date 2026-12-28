import { RouterProvider, createMemoryHistory, createRootRoute, createRouter } from "@tanstack/react-router"
import { render, screen } from "@testing-library/react"
import { Link, useParams, usePathname, useRouter } from "fumadocs-core/framework"
import { TanstackProvider } from "fumadocs-core/framework/tanstack"
import { describe, expect, it } from "vite-plus/test"

import { DocsFramework } from "~/src/presentation/components/custom/docs/docs-framework"

import { ROUTES } from "~/src/routes"

const Probe = () => {
  const pathname = usePathname()
  const params = useParams()
  const router = useRouter()

  return (
    <>
      <p>{pathname}</p>
      <p>{typeof router.push}</p>
      <p>{JSON.stringify(params)}</p>
      <Link href={ROUTES.DOCS.PROJECT.CHANGELOG.INDEX}>Changelog</Link>
    </>
  )
}

describe(DocsFramework, () => {
  it("shows the docs the changelog as the current page on an older page of it, with the router's links, params and navigation", async () => {
    const router = createRouter({
      history: createMemoryHistory({ initialEntries: [`${ROUTES.DOCS.PROJECT.CHANGELOG.PAGE.BASE}/2`] }),
      routeTree: createRootRoute({
        component: () => (
          <TanstackProvider>
            <DocsFramework>
              <Probe />
            </DocsFramework>
          </TanstackProvider>
        ),
      }),
    })
    render(<RouterProvider router={router} />)

    await expect(screen.findByText(ROUTES.DOCS.PROJECT.CHANGELOG.INDEX)).resolves.toBeInTheDocument()
    expect(screen.getByText("function")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Changelog" })).toHaveAttribute("href", ROUTES.DOCS.PROJECT.CHANGELOG.INDEX)
  })
})
