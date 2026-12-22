import { createMemoryHistory } from "@tanstack/react-router"
import { getRequest } from "@tanstack/react-start/server"
import { cleanup, render, screen, within } from "@testing-library/react"
import { IntlProvider, type Messages, type TranslationValues, createTranslator } from "use-intl"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"
import { renderWithRouter } from "~/src/platform/testing/lib/render"
import { leafRouteMatch } from "~/src/platform/testing/lib/route-match"

import { getTestMessages, matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { routePage } from "~/src/routes/__test__/fixtures/route-page"
import { Route as FeaturesRoute } from "~/src/routes/_site._marketing.features"

import { FEATURE_CATALOGUE, FEATURE_SOURCE, FEATURE_SOURCES, type FeatureSource } from "~/src/data/feature-catalogue"
import { FEATURE_STATUS, MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { FeaturesPending } from "~/src/presentation/components/custom/features/features-pending"

import licenseNavigation from "~/messages/en-US/navigation.license.json"
import page from "~/messages/en-US/pages.features.json"
import { getRouter } from "~/src/router"
import { ROUTES } from "~/src/routes"

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex: vi.fn<() => Promise<never[]>>(() => Promise.resolve([])) }))

const messages = createTranslator<Messages>({ locale: I18N.DEFAULT_LOCALE, messages: getTestMessages(I18N.DEFAULT_LOCALE) })

const titles = ({ key, values }: { readonly key: string; readonly values?: TranslationValues }): string =>
  messages(`feature-catalogue.${key}`, values)

const copy = ({ key, values }: { readonly key: string; readonly values?: TranslationValues }): string =>
  messages(`pages.features.${key}`, values)

const markOf = (sources: readonly FeatureSource[]): FeatureSource =>
  sources.includes(FEATURE_SOURCE.CLI) ? FEATURE_SOURCE.CLI : FEATURE_SOURCE.SITE

const FeaturesPage = routePage(FeaturesRoute)

afterEach(() => {
  cleanup()
})

describe("the features page", () => {
  it("lists every feature under its group, with its description, a mark for where you get it and a link to its docs, and describes the page and its breadcrumb for search", () => {
    renderWithRouter({
      ui: (
        <IntlProvider locale={I18N.DEFAULT_LOCALE} messages={getTestMessages(I18N.DEFAULT_LOCALE)} timeZone="UTC">
          <FeaturesPage />
        </IntlProvider>
      ),
    })

    expect(screen.getByRole("heading", { level: 1, name: page.title })).toBeVisible()

    const structuredData: unknown = JSON.parse(present(document.querySelector(`script[type="${CONTENT_TYPE.LD_JSON}"]`)?.innerHTML))

    expect(structuredData).toMatchObject({
      "@graph": [
        { "@type": "WebPage", name: page.metadata.title },
        { "@type": "BreadcrumbList", itemListElement: [{ position: 1 }, { name: page.breadcrumb, position: 2 }] },
      ],
    })

    for (const source of FEATURE_SOURCES) {
      expect(screen.getAllByText(titles({ key: `sources.${source}` })).map(({ tagName }) => tagName)).toContain("LI")
    }

    for (const group of FEATURE_CATALOGUE) {
      const section = screen.getByRole("region", { name: titles({ key: `groups.${group.id}.title` }) })

      for (const feature of group.features) {
        const name = titles({ key: `groups.${group.id}.features.${feature.id}`, values: REPOSITORY_FACTS })
        const item = within(section).getByRole("link", { name }).closest("li")

        expect(within(section).getByRole("link", { name })).toHaveAttribute("href", feature.docs)
        expect(item).toHaveTextContent(
          matchedText(
            copy({ key: `features.${feature.id}`, values: { ...REPOSITORY_FACTS, withdrawal: licenseNavigation.footer.withdrawal } }),
          ),
        )
        expect(item).toHaveTextContent(titles({ key: `sources.${markOf(feature.sources)}` }))
        expect(item?.textContent.includes(titles({ key: "status.arriving" }))).toBe(feature.status === FEATURE_STATUS.ARRIVING)
      }
    }

    expect(screen.getByText(copy({ key: "cta.body" }))).toBeVisible()
    expect(screen.getByRole("link", { name: page.cta.pricing })).toHaveAttribute("href", `${ROUTES.HOME}#${MARKETING_SECTION_IDS.PRICING}`)
    expect(screen.getByRole("link", { name: page.cta.roadmap })).toHaveAttribute("href", ROUTES.DOCS.PROJECT.ROADMAP)
  })

  it("shows a skeleton of the groups while the page loads", () => {
    const { container } = render(<FeaturesPending />)

    expect(container.querySelector("[aria-busy=true]")).toBeInTheDocument()
  })

  it("describes the page for search with the number of languages", async () => {
    vi.mocked(getRequest).mockReturnValue(new Request(`http://127.0.0.1:3000${ROUTES.FEATURES}`))
    const router = getRouter()
    router.update({ context: router.options.context, history: createMemoryHistory({ initialEntries: [ROUTES.FEATURES] }) })
    await router.load()

    expect(leafRouteMatch(router)?.loaderData).toMatchObject({
      metadata: {
        description: copy({ key: "metadata.description", values: { languages: REPOSITORY_FACTS.languages } }),
        title: page.metadata.title,
      },
    })
  })
})
