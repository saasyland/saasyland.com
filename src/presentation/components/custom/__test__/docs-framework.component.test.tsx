import { RouterProvider, createMemoryHistory, createRootRoute, createRouter } from "@tanstack/react-router"
import { render, screen } from "@testing-library/react"
import { Link, useParams, usePathname, useRouter } from "fumadocs-core/framework"
import { TanstackProvider } from "fumadocs-core/framework/tanstack"
import { expect, it } from "vite-plus/test"

import { DocsFramework, docsPathname } from "~/src/presentation/components/custom/docs-framework"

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
      <Link href={ROUTES.DOCS.PROJECT.CHANGELOG}>Changelog</Link>
    </>
  )
}

it.each([
  [`${ROUTES.DOCS.PROJECT.CHANGELOG}/2026-11-15`, ROUTES.DOCS.PROJECT.CHANGELOG],
  [`/pl-PL${ROUTES.DOCS.PROJECT.CHANGELOG}/2026-11-15`, `/pl-PL${ROUTES.DOCS.PROJECT.CHANGELOG}`],
  [ROUTES.DOCS.PROJECT.ROADMAP, ROUTES.DOCS.PROJECT.ROADMAP],
])("gives the docs the changelog's own address on the page of one of its days, %s", (pathname, docs) => {
  expect(docsPathname(pathname)).toBe(docs)
})

it("shows the docs the changelog as the current page on a day of it, with the router's links, params and navigation", async () => {
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [`${ROUTES.DOCS.PROJECT.CHANGELOG}/2026-11-15`] }),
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

  expect(await screen.findByText(ROUTES.DOCS.PROJECT.CHANGELOG)).toBeInTheDocument()
  expect(screen.getByText("function")).toBeInTheDocument()
  expect(screen.getByRole("link", { name: "Changelog" })).toHaveAttribute("href", ROUTES.DOCS.PROJECT.CHANGELOG)
})
