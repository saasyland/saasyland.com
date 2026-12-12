import type { ReactNode } from "react"

import { TreeContextProvider } from "@fumadocs/base-ui/contexts/tree"
import { getRequest } from "@tanstack/react-start/server"
import { render, screen, within } from "@testing-library/react"
import { FrameworkProvider } from "fumadocs-core/framework"
import type { Root } from "fumadocs-core/page-tree"
import { beforeEach, expect, it, vi } from "vite-plus/test"

import { DocsMap, SectionPages } from "~/src/presentation/components/custom/docs-map"

const TREE: Root = {
  children: [
    { name: "Documentation", type: "page", url: "/docs" },
    {
      children: [
        { description: "How code is laid out.", name: "Directory structure", type: "page", url: "/docs/architecture/directory-structure" },
        { name: "Providers", type: "page", url: "/docs/architecture/providers" },
        { type: "separator" },
      ],
      index: { name: "Architecture overview", type: "page", url: "/docs/architecture" },
      name: "Architecture",
      type: "folder",
    },
    {
      children: [
        { name: "SaaSy Land CLI", type: "page", url: "/docs/cli" },
        { name: "Release notes", type: "page", url: "/docs/cli/releases" },
      ],
      name: "CLI",
      type: "folder",
    },
  ],
  name: "Docs",
}

const PARAMS = {}
const ROUTER = { push: vi.fn<(url: string) => void>(), refresh: vi.fn<() => void>() }

const renderAt = ({ children, pathname }: { readonly children: ReactNode; readonly pathname: string }) =>
  render(
    <FrameworkProvider useParams={() => PARAMS} usePathname={() => pathname} useRouter={() => ROUTER}>
      <TreeContextProvider tree={TREE}>{children}</TreeContextProvider>
    </FrameworkProvider>,
  )

beforeEach(() => {
  vi.mocked(getRequest).mockReturnValue(new Request("http://127.0.0.1:3000/pl-PL/docs"))
})

it("lists every section with its pages in the tree's order, its title linking its index page in the reader's locale", () => {
  renderAt({ children: <DocsMap />, pathname: "/docs" })

  expect(screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toStrictEqual(["Architecture", "CLI"])
  expect(screen.getByRole("link", { name: "Architecture" })).toHaveAttribute("href", "/pl-PL/docs/architecture")
  expect(within(screen.getByRole("heading", { name: "CLI" })).queryByRole("link")).not.toBeInTheDocument()
  expect(screen.queryByRole("link", { name: "Documentation" })).not.toBeInTheDocument()
  expect(
    screen.getAllByRole("list").map((list) =>
      within(list)
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")]),
    ),
  ).toStrictEqual([
    [
      ["Directory structure", "/pl-PL/docs/architecture/directory-structure"],
      ["Providers", "/pl-PL/docs/architecture/providers"],
    ],
    [
      ["SaaSy Land CLI", "/pl-PL/docs/cli"],
      ["Release notes", "/pl-PL/docs/cli/releases"],
    ],
  ])
})

it("lists the pages of the section whose index holds it, each with its description when it has one", () => {
  renderAt({ children: <SectionPages />, pathname: "/docs/architecture" })

  expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toStrictEqual([
    "Directory structureHow code is laid out.",
    "Providers",
  ])
  expect(screen.getByRole("link", { name: "Directory structure" })).toHaveAttribute("href", "/pl-PL/docs/architecture/directory-structure")
})

it("lists nothing on a page that is not the index of a section", () => {
  const { container } = renderAt({ children: <SectionPages />, pathname: "/docs" })

  expect(container).toBeEmptyDOMElement()
})
