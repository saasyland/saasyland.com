import type { ReactNode } from "react"

import { getRequest } from "@tanstack/react-start/server"
import { render, screen, within } from "@testing-library/react"
import { FrameworkProvider } from "fumadocs-core/framework"
import type { Root } from "fumadocs-core/page-tree"
import { TreeContextProvider } from "fumadocs-ui/contexts/tree"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { DocsMap } from "~/src/presentation/components/custom/docs/docs-map"
import { SectionPages } from "~/src/presentation/components/custom/docs/section-pages"

import { ROUTES } from "~/src/routes"

const TREE: Root = {
  children: [
    { name: "Documentation", type: "page", url: ROUTES.DOCS.INDEX },
    {
      children: [
        { description: "How code is laid out.", name: "Directory structure", type: "page", url: "/docs/architecture/directory-structure" },
        {
          children: [{ name: "The Worker", type: "page", url: "/docs/architecture/performance/worker" }],
          index: { description: "Why pages load fast.", name: "Performance overview", type: "page", url: "/docs/architecture/performance" },
          name: "Performance",
          type: "folder",
        },
        { name: "Providers", type: "page", url: "/docs/architecture/providers" },
        { type: "separator" },
      ],
      index: { name: "Architecture overview", type: "page", url: "/docs/architecture" },
      name: "Architecture",
      type: "folder",
    },
    {
      children: [
        { name: "SaaSy Land CLI", type: "page", url: ROUTES.DOCS.CLI },
        { name: "Release notes", type: "page", url: "/docs/cli/releases" },
        { children: [{ name: "Beta releases", type: "page", url: "/docs/cli/archive/beta" }], name: "Archive", type: "folder" },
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

describe(DocsMap, () => {
  it("lists every section with its pages and folders in the tree's order, each title linking its index page in the reader's locale", () => {
    renderAt({ children: <DocsMap />, pathname: ROUTES.DOCS.INDEX })

    expect(screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toStrictEqual(["Architecture", "CLI"])
    expect(screen.getByRole("link", { name: "Architecture" })).toHaveAttribute("href", "/pl-PL/docs/architecture")
    expect(within(screen.getByRole("heading", { name: "CLI" })).queryByRole("link")).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Documentation" })).not.toBeInTheDocument()
    expect(screen.getByText("Archive")).toBeVisible()
    expect(screen.queryByRole("link", { name: "Archive" })).not.toBeInTheDocument()
    expect(
      screen.getAllByRole("list").map((list) =>
        within(list)
          .getAllByRole("link")
          .map((link) => [link.textContent, link.getAttribute("href")]),
      ),
    ).toStrictEqual([
      [
        ["Directory structure", "/pl-PL/docs/architecture/directory-structure"],
        ["Performance", "/pl-PL/docs/architecture/performance"],
        ["The Worker", "/pl-PL/docs/architecture/performance/worker"],
        ["Providers", "/pl-PL/docs/architecture/providers"],
      ],
      [["The Worker", "/pl-PL/docs/architecture/performance/worker"]],
      [
        ["SaaSy Land CLI", "/pl-PL/docs/cli"],
        ["Release notes", "/pl-PL/docs/cli/releases"],
        ["Beta releases", "/pl-PL/docs/cli/archive/beta"],
      ],
      [["Beta releases", "/pl-PL/docs/cli/archive/beta"]],
    ])
  })

  it("lists the pages and folders of the section whose index holds it, each with its description when it has one", () => {
    renderAt({ children: <SectionPages />, pathname: "/docs/architecture" })

    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toStrictEqual([
      "Directory structureHow code is laid out.",
      "PerformanceWhy pages load fast.",
      "Providers",
    ])
    expect(screen.getByRole("link", { name: "Directory structure" })).toHaveAttribute(
      "href",
      "/pl-PL/docs/architecture/directory-structure",
    )
    expect(screen.getByRole("link", { name: "Performance" })).toHaveAttribute("href", "/pl-PL/docs/architecture/performance")
  })

  it("leaves a folder without an index page out of its section's list", () => {
    renderAt({ children: <SectionPages />, pathname: ROUTES.DOCS.CLI })

    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toStrictEqual(["SaaSy Land CLI", "Release notes"])
  })

  it("lists nothing on a page that is not the index of a section", () => {
    const { container } = renderAt({ children: <SectionPages />, pathname: ROUTES.DOCS.INDEX })

    expect(container).toBeEmptyDOMElement()
  })
})
