import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { matchedText, testTranslator } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { FEATURE } from "~/src/modules/_core/constants/feature"
import { FEATURE_CATALOGUE } from "~/src/modules/_core/constants/feature-catalogue"
import { HTTP } from "~/src/modules/_core/constants/http"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { present } from "~/src/lib/testing/lib/present"
import { renderPage } from "~/src/lib/testing/render/page"

import { FeaturesPending } from "~/src/presentation/components/custom/features/features-pending"

import licenseNavigation from "~/messages/en-US/navigation.license.json"
import messages from "~/messages/en-US/pages.features.json"
import { ROUTES } from "~/src/routes"

const catalogue = testTranslator({ locale: I18N.SUPPORTED_LOCALE.EN_US, namespace: NAMESPACES.FEATURE_CATALOGUE })
const page = testTranslator({ locale: I18N.SUPPORTED_LOCALE.EN_US, namespace: NAMESPACES.PAGES.FEATURES })

describe("the features page", () => {
  it("describes the page and its breadcrumb for search", async () => {
    await renderPage({ path: ROUTES.FEATURES })

    const structuredData = present(document.querySelector(`script[type="${HTTP.CONTENT_TYPE.LD_JSON}"]`)?.textContent)

    expect(JSON.parse(structuredData)).toMatchObject({
      "@graph": [
        { "@type": "WebPage", name: messages.metadata.title },
        { "@type": "BreadcrumbList", itemListElement: [{ position: 1 }, { name: messages.breadcrumb, position: 2 }] },
      ],
    })
  })

  it("explains the marks for where you get a feature, and ends at the prices and the roadmap", async () => {
    await renderPage({ path: ROUTES.FEATURES })
    const main = within(screen.getByRole("main"))

    expect(main.getByRole("heading", { level: 1, name: messages.title })).toBeVisible()

    for (const source of FEATURE.SOURCES) {
      expect(main.getAllByText(catalogue(`sources.${source}`)).map(({ tagName }) => tagName)).toContain("LI")
    }

    expect(main.getByText(messages.cta.body)).toBeVisible()
    expect(main.getByRole("link", { name: messages.cta.pricing })).toHaveAttribute(
      "href",
      `${ROUTES.HOME}#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`,
    )
    expect(main.getByRole("link", { name: messages.cta.roadmap })).toHaveAttribute("href", ROUTES.DOCS.PROJECT.ROADMAP)
  })

  it("lists every feature under its group, with its description, a mark for where you get it and a link to its docs", async () => {
    await renderPage({ path: ROUTES.FEATURES })

    for (const group of FEATURE_CATALOGUE) {
      const section = within(screen.getByRole("region", { name: catalogue(`groups.${group.id}.title`) }))

      for (const feature of group.features) {
        const link = section.getByRole("link", { name: catalogue(`groups.${group.id}.features.${feature.id}`, REPOSITORY_FACTS) })
        const item = present(link.closest("li"))
        const source = present(FEATURE.SOURCES.find((candidate) => feature.sources.includes(candidate)))
        const description = page(`features.${feature.id}`, { ...REPOSITORY_FACTS, withdrawal: licenseNavigation.footer.withdrawal })

        expect(link).toHaveAttribute("href", feature.docs)
        expect(item).toHaveTextContent(matchedText(description))
        expect(item).toHaveTextContent(catalogue(`sources.${source}`))
        expect(item.textContent.includes(catalogue("status.arriving"))).toBe(feature.status === FEATURE.STATUS.ARRIVING)
      }
    }
  })

  it("shows a skeleton of the groups while the page loads", () => {
    const { container } = render(<FeaturesPending />)

    expect(container.querySelector("[aria-busy=true]")).toBeInTheDocument()
  })
})
