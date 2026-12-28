import { screen, within } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { TEST_STAR_COUNT, seedStarCount } from "~/src/integrations/github/__test__/fixtures/star-count"
import { matchedText, testTranslator } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { CLI } from "~/src/modules/_core/constants/cli"
import { COMPARED_KITS } from "~/src/modules/_core/constants/compared-kits"
import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { HTTP } from "~/src/modules/_core/constants/http"
import { PRICING } from "~/src/modules/_core/constants/pricing"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { present } from "~/src/lib/testing/lib/present"
import { renderPage } from "~/src/lib/testing/render/page"

import { expectMarketingSkeleton } from "~/src/presentation/components/custom/page/__test__/fixtures/marketing-pending"
import { ProductPagePending } from "~/src/presentation/components/custom/product-pages/product-page-pending"

import openSourceMessages from "~/messages/en-US/pages.open-source.json"
import tanstackStartMessages from "~/messages/en-US/pages.tanstack-start.json"
import { APP_GITHUB_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const structuredData = (): unknown =>
  JSON.parse(present(document.querySelector(`script[type="${HTTP.CONTENT_TYPE.LD_JSON}"]`)?.textContent))

const renderOpenSource = () => renderPage({ path: ROUTES.OPEN_SOURCE, seed: seedStarCount })

describe("the TanStack Start page", () => {
  it("leads with the kit, the way to pricing and the command that creates a project", async () => {
    await renderPage({ path: ROUTES.TANSTACK_START })
    const main = within(screen.getByRole("main"))

    expect(main.getByRole("heading", { level: 1, name: tanstackStartMessages.title })).toBeVisible()

    for (const pricing of main.getAllByRole("link", { name: tanstackStartMessages.ctaPrimary })) {
      expect(pricing).toHaveAttribute("href", `${ROUTES.HOME}#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`)
    }

    expect(main.getByRole("link", { name: tanstackStartMessages.ctaSecondary })).toHaveAttribute("href", ROUTES.DOCS.CLI)
    expect(main.getByText(CLI.LINE.INIT.command)).toBeVisible()
    expect(main.getByRole("button", { name: tanstackStartMessages.command.copy })).toBeVisible()
  })

  it("draws the folders the default answers write, with what each one holds", async () => {
    await renderPage({ path: ROUTES.TANSTACK_START })

    const tree = within(screen.getByRole("figure", { name: tanstackStartMessages.tree.label }))

    expect(tree.getByText("src/")).toBeVisible()
    expect(tree.getByText("saasyland.json")).toBeVisible()

    for (const note of Object.values(tanstackStartMessages.tree.entries)) {
      expect(tree.getByText(matchedText(note))).toBeVisible()
    }
  })

  it("describes every module and lists what the CLI generates today", async () => {
    await renderPage({ path: ROUTES.TANSTACK_START })

    for (const { label } of Object.values(tanstackStartMessages.modules.items)) {
      expect(screen.getByText(label, { selector: "dt" })).toBeVisible()
    }

    const heading = screen.getByRole("heading", { level: 2, name: tanstackStartMessages.today.title })
    const today = within(present(heading.closest("section")))

    expect(today.getAllByRole("listitem")).not.toHaveLength(0)
    expect(today.getByRole("link", { name: "roadmap" })).toHaveAttribute("href", ROUTES.DOCS.PROJECT.ROADMAP)
  })

  it("compares the kit with supastarter, MakerKit and TanStarter, links their pages and the full comparison", async () => {
    await renderPage({ path: ROUTES.TANSTACK_START })

    const table = within(screen.getByRole("table", { name: tanstackStartMessages.compare.label }))

    expect(table.getAllByRole("row")).toHaveLength(Object.keys(tanstackStartMessages.compare.rows).length + 1)
    expect(table.getByRole("link", { name: "supastarter" })).toHaveAttribute("rel", "noopener noreferrer")
    expect(table.getByRole("link", { name: "MakerKit" })).toHaveAttribute("href", "https://makerkit.dev/tanstack-start")
    expect(table.getByRole("link", { name: "TanStarter" })).toHaveAttribute("href", "https://tanstarter.dev")
    expect(table.getByText("$349, $799 or $1,499, for one, five or ten developers")).toBeVisible()
    expect(table.getByText("$199, for unlimited projects")).toBeVisible()
    expect(screen.getByRole("link", { name: tanstackStartMessages.compare.more })).toHaveAttribute(
      "href",
      `${ROUTES.BLOG.INDEX}/best-tanstack-start-saas-starter-kits`,
    )
  })

  it("keeps TanStarter's list price the lowest of the four, as the verdict says", () => {
    const prices = [
      ...Object.values(PRICING.TIER_PRICES),
      ...Object.values(COMPARED_KITS.LIST_PRICES).flatMap((tiers) => Object.values(tiers)),
    ]

    expect(Math.min(...prices)).toBe(COMPARED_KITS.LIST_PRICES.tanstarter.lifetime)
  })

  it("answers the buyer's questions on the page and describes the page in its structured data", async () => {
    await renderPage({ path: ROUTES.TANSTACK_START })

    for (const { question } of Object.values(tanstackStartMessages.faq.items)) {
      expect(screen.getByRole("heading", { level: 3, name: question })).toBeVisible()
    }

    expect(screen.getByRole("link", { name: "what the open-source code includes" })).toHaveAttribute("href", ROUTES.OPEN_SOURCE)
    expect(structuredData()).toMatchObject({
      "@graph": [
        { "@type": "WebPage", name: tanstackStartMessages.metadata.title },
        { "@type": "BreadcrumbList", itemListElement: [{ position: 1 }, { position: 2 }] },
      ],
    })
  })
})

describe("the open-source page", () => {
  it("shows the stars, the repository and the clone command", async () => {
    await renderOpenSource()
    const main = within(screen.getByRole("main"))

    expect(main.getByRole("heading", { level: 1, name: openSourceMessages.title })).toBeVisible()
    expect(main.getByText(new Intl.NumberFormat(I18N.SUPPORTED_LOCALE.EN_US).format(TEST_STAR_COUNT))).toBeVisible()
    expect(main.getByRole("link", { name: new RegExp(`^${openSourceMessages.ctaPrimary}`, "u") })).toHaveAttribute("href", APP_GITHUB_URL)
    expect(document.querySelector("[data-slot=button-group-separator]")).toBeInTheDocument()
    expect(main.getByRole("link", { name: openSourceMessages.ctaSecondary })).toHaveAttribute("href", `${ROUTES.OPEN_SOURCE}#cli`)
    expect(main.getByText(`git clone ${APP_GITHUB_URL}.git`)).toBeVisible()

    for (const guide of main.getAllByRole("link", { name: "the getting-started guide" })) {
      expect(guide).toHaveAttribute("href", ROUTES.DOCS.GETTING_STARTED)
    }
  })

  it("lists what the MIT code includes with the counts measured from the repository", async () => {
    await renderOpenSource()

    for (const { label } of Object.values(openSourceMessages.includes.items)) {
      expect(screen.getByText(label, { selector: "dt" })).toBeVisible()
    }

    const testFiles = new RegExp(`^${REPOSITORY_FACTS.testFiles} test files`, "u")

    expect(screen.getByText(testFiles)).toBeVisible()
  })

  it("sets cloning against generating, and links the licence's scope", async () => {
    await renderOpenSource()

    const table = within(screen.getByRole("table", { name: openSourceMessages.cli.label }))

    expect(table.getAllByRole("row")).toHaveLength(Object.keys(openSourceMessages.cli.rows).length + 1)
    expect(table.getByRole("link", { name: "what the CLI generates today" })).toHaveAttribute("href", ROUTES.TANSTACK_START)
    expect(screen.getByRole("link", { name: "The Licensing section of README.md" })).toHaveAttribute("href", `${APP_GITHUB_URL}#licensing`)
    expect(screen.getByRole("link", { name: openSourceMessages.cta.secondary })).toHaveAttribute("href", ROUTES.TANSTACK_START)
  })

  it("describes the repository as source code in its structured data", async () => {
    await renderOpenSource()

    expect(structuredData()).toHaveProperty(
      "@graph",
      expect.arrayContaining([
        expect.objectContaining({ "@type": "SoftwareSourceCode", codeRepository: APP_GITHUB_URL }),
        expect.objectContaining({ "@type": "WebPage", name: openSourceMessages.metadata.title }),
      ]),
    )
  })
})

describe.each([
  { namespace: NAMESPACES.PAGES.TANSTACK_START, path: ROUTES.TANSTACK_START },
  { namespace: NAMESPACES.PAGES.OPEN_SOURCE, path: ROUTES.OPEN_SOURCE },
])("the product page at $path", ({ namespace, path }) => {
  it.each(I18N.SUPPORTED_LOCALES)("renders completely in %s", async (locale) => {
    await renderPage({ locale, path })

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(testTranslator({ locale, namespace })("title"))
    expect(screen.getByRole("main")).not.toHaveTextContent(namespace)
    expect(screen.getByRole("main")).not.toHaveTextContent(NAMESPACES.STACK.REPOSITORY_FACTS)
  })
})

describe("the product pages", () => {
  it.each([ROUTES.TANSTACK_START, ROUTES.OPEN_SOURCE, `/pl-PL${ROUTES.OPEN_SOURCE}`])("renders the product page skeleton at %s", (path) => {
    expectMarketingSkeleton({ Page: ProductPagePending, path })
  })
})
