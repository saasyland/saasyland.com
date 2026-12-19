import { QueryClient } from "@tanstack/react-query"
import { cleanup, screen, within } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { renderWithRouter } from "~/src/platform/testing/lib/render"

import { starCountQuery } from "~/src/integrations/github/github.star-query"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { Route as OpenSourceRoute } from "~/src/routes/_site._marketing.open-source"
import { Route as TanstackStartRoute } from "~/src/routes/_site._marketing.tanstack-start"

import { CLI_INIT_COMMAND } from "~/src/data/cli"
import { TIER_PRICES } from "~/src/data/license"

import { expectMarketingSkeleton, stubMarketingObservers } from "~/src/presentation/components/custom/__test__/fixtures/marketing-pending"
import { LIST_PRICES } from "~/src/presentation/components/custom/product-pages/kit-comparison"
import { ProductPagePending } from "~/src/presentation/components/custom/product-pages/product-page-pending"

import openSourceMessages from "~/messages/en-US/pages.open-source.json"
import tanstackStartMessages from "~/messages/en-US/pages.tanstack-start.json"
import { APP_GITHUB_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const STAR_COUNT = 4321

const STRUCTURED_DATA = `script[type="${CONTENT_TYPE.LD_JSON}"]`

const NO_BREAK_SPACE = /\u00A0/gu

const plain = (text: string): string => text.replaceAll(NO_BREAK_SPACE, " ")

stubMarketingObservers()

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const pageOf = (route: typeof OpenSourceRoute | typeof TanstackStartRoute) => {
  const Page = route.options.component
  if (Page === undefined) {
    throw new Error("The route has no page component")
  }

  return Page
}

const renderPage = ({
  locale = "en-US",
  route,
}: {
  readonly locale?: SupportedLocale
  readonly route: typeof OpenSourceRoute | typeof TanstackStartRoute
}) => {
  const Page = pageOf(route)
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  queryClient.setQueryData(starCountQuery.queryKey, STAR_COUNT)

  return renderWithRouter({
    queryClient,
    ui: (
      <IntlProvider formats={I18N.FORMATS} locale={locale} messages={getTestMessages(locale)} timeZone={I18N.DEFAULT_TIMEZONE}>
        <Page />
      </IntlProvider>
    ),
  })
}

const nodeSchema = zod.looseObject({ "@type": zod.string() })

const graphSchema = zod.object({ "@graph": zod.array(nodeSchema) })

type GraphNode = zod.infer<typeof nodeSchema>

const structuredGraph = (container: HTMLElement): GraphNode[] => {
  const script = container.querySelector(STRUCTURED_DATA)
  if (script === null) {
    throw new Error("The page has no structured data")
  }

  return graphSchema.parse(JSON.parse(script.innerHTML))["@graph"]
}

const nodeOf = ({ graph, type }: { readonly graph: readonly GraphNode[]; readonly type: string }): GraphNode => {
  const node = graph.find((entry) => entry["@type"] === type)
  if (node === undefined) {
    throw new Error(`The structured data has no ${type}`)
  }

  return node
}

describe("the TanStack Start page", () => {
  it("leads with the kit, the way to pricing and the command that creates a project", () => {
    renderPage({ route: TanstackStartRoute })

    expect(screen.getByRole("heading", { level: 1, name: tanstackStartMessages.title })).toBeVisible()
    expect(screen.getAllByRole("link", { name: tanstackStartMessages.ctaPrimary })[0]).toHaveAttribute("href", `/#pricing`)
    expect(screen.getByRole("link", { name: tanstackStartMessages.ctaSecondary })).toHaveAttribute("href", ROUTES.DOCS.CLI)
    expect(screen.getByText(CLI_INIT_COMMAND)).toBeVisible()
    expect(screen.getByRole("button", { name: tanstackStartMessages.command.copy })).toBeVisible()
  })

  it("draws the folders the default answers write, with what each one holds", () => {
    renderPage({ route: TanstackStartRoute })

    const tree = screen.getByRole("figure", { name: tanstackStartMessages.tree.label })
    expect(within(tree).getByText("src/")).toBeVisible()
    expect(within(tree).getByText("saasyland.json")).toBeVisible()
    for (const note of Object.values(tanstackStartMessages.tree.entries)) {
      expect(within(tree).getByText(plain(note))).toBeVisible()
    }
  })

  it("describes every module and lists what the CLI generates today", () => {
    renderPage({ route: TanstackStartRoute })

    for (const { label } of Object.values(tanstackStartMessages.modules.items)) {
      expect(screen.getByText(label, { selector: "dt" })).toBeVisible()
    }

    const today = screen.getByRole("heading", { level: 2, name: tanstackStartMessages.today.title }).closest("section")
    expect(within(today ?? document.body).getAllByRole("listitem").length).toBeGreaterThan(0)
    expect(within(today ?? document.body).getByRole("link", { name: "roadmap" })).toHaveAttribute("href", ROUTES.DOCS.PROJECT.ROADMAP)
  })

  it("compares the kit with supastarter, MakerKit and TanStarter, links their pages and the full comparison", () => {
    renderPage({ route: TanstackStartRoute })

    const table = screen.getByRole("table", { name: tanstackStartMessages.compare.label })
    expect(within(table).getAllByRole("row")).toHaveLength(Object.keys(tanstackStartMessages.compare.rows).length + 1)
    expect(within(table).getByRole("link", { name: "supastarter" })).toHaveAttribute("rel", "noopener noreferrer")
    expect(within(table).getByRole("link", { name: "MakerKit" })).toHaveAttribute("href", "https://makerkit.dev/tanstack-start")
    expect(within(table).getByRole("link", { name: "TanStarter" })).toHaveAttribute("href", "https://tanstarter.dev")
    expect(within(table).getByText("$349, $799 or $1,499, for one, five or ten developers")).toBeVisible()
    expect(within(table).getByText("$199, for unlimited projects")).toBeVisible()
    expect(screen.getByRole("link", { name: tanstackStartMessages.compare.more })).toHaveAttribute(
      "href",
      `${ROUTES.BLOG.INDEX}/best-tanstack-start-saas-starter-kits`,
    )
  })

  it("keeps TanStarter's list price the lowest of the four, as the verdict says", () => {
    const prices = [...Object.values(TIER_PRICES), ...Object.values(LIST_PRICES).flatMap((tiers) => Object.values(tiers))]

    expect(Math.min(...prices)).toBe(LIST_PRICES.tanstarter.lifetime)
  })

  it("answers the buyer's questions on the page and describes the page in its structured data", () => {
    const { container } = renderPage({ route: TanstackStartRoute })

    const questions = Object.values(tanstackStartMessages.faq.items)
    for (const { question } of questions) {
      expect(screen.getByRole("heading", { level: 3, name: question })).toBeVisible()
    }

    expect(screen.getByRole("link", { name: "what the open-source code includes" })).toHaveAttribute("href", ROUTES.OPEN_SOURCE)

    const graph = structuredGraph(container)
    expect(graph.map((node) => node["@type"])).toStrictEqual(["WebPage", "BreadcrumbList"])
    expect(nodeOf({ graph, type: "WebPage" })).toMatchObject({ name: tanstackStartMessages.metadata.title })
    expect(nodeOf({ graph, type: "BreadcrumbList" })["itemListElement"]).toHaveLength(2)
  })

  it.each(I18N.SUPPORTED_LOCALES)("renders completely in %s", (locale) => {
    const { container } = renderPage({ locale, route: TanstackStartRoute })

    expect(container).not.toHaveTextContent("pages.tanstack-start")
    expect(container).not.toHaveTextContent("stack.repository-facts")
  })
})

describe("the open-source page", () => {
  it("shows the stars, the repository and the clone command", () => {
    const { container } = renderPage({ route: OpenSourceRoute })

    expect(screen.getByRole("heading", { level: 1, name: openSourceMessages.title })).toBeVisible()
    expect(screen.getByText(new Intl.NumberFormat("en-US").format(STAR_COUNT))).toBeVisible()
    expect(screen.getByRole("link", { name: new RegExp(`^${openSourceMessages.ctaPrimary}`, "u") })).toHaveAttribute("href", APP_GITHUB_URL)
    expect(container.querySelector("[data-slot=button-group-separator]")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: openSourceMessages.ctaSecondary })).toHaveAttribute("href", `${ROUTES.OPEN_SOURCE}#cli`)
    expect(screen.getByText(`git clone ${APP_GITHUB_URL}.git`)).toBeVisible()
    expect(screen.getAllByRole("link", { name: "the getting-started guide" })[0]).toHaveAttribute("href", ROUTES.DOCS.GETTING_STARTED)
  })

  it("lists what the MIT code includes with the counts measured from the repository", () => {
    renderPage({ route: OpenSourceRoute })

    for (const { label } of Object.values(openSourceMessages.includes.items)) {
      expect(screen.getByText(label, { selector: "dt" })).toBeVisible()
    }

    const testFiles = new RegExp(`^${String(REPOSITORY_FACTS.testFiles)} test files`, "u")
    expect(screen.getByText(testFiles)).toBeVisible()
  })

  it("sets cloning against generating, and links the licence's scope", () => {
    renderPage({ route: OpenSourceRoute })

    const table = screen.getByRole("table", { name: openSourceMessages.cli.label })
    expect(within(table).getAllByRole("row")).toHaveLength(Object.keys(openSourceMessages.cli.rows).length + 1)
    expect(within(table).getByRole("link", { name: "what the CLI generates today" })).toHaveAttribute("href", ROUTES.TANSTACK_START)
    expect(screen.getByRole("link", { name: "The Licensing section of README.md" })).toHaveAttribute("href", `${APP_GITHUB_URL}#licensing`)
    expect(screen.getByRole("link", { name: openSourceMessages.cta.secondary })).toHaveAttribute("href", ROUTES.TANSTACK_START)
  })

  it("describes the repository as source code in its structured data", () => {
    const { container } = renderPage({ route: OpenSourceRoute })

    const graph = structuredGraph(container)
    expect(nodeOf({ graph, type: "SoftwareSourceCode" })).toMatchObject({ codeRepository: APP_GITHUB_URL })
    expect(nodeOf({ graph, type: "WebPage" })).toMatchObject({ name: openSourceMessages.metadata.title })
  })

  it.each(I18N.SUPPORTED_LOCALES)("renders completely in %s", (locale) => {
    const { container } = renderPage({ locale, route: OpenSourceRoute })

    expect(container).not.toHaveTextContent("pages.open-source")
  })
})

it.each([ROUTES.TANSTACK_START, ROUTES.OPEN_SOURCE, `/pl-PL${ROUTES.OPEN_SOURCE}`])("renders the product page skeleton at %s", (path) => {
  expectMarketingSkeleton({ Page: ProductPagePending, path })
})
