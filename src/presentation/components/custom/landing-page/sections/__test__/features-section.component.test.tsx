import { cleanup, screen } from "@testing-library/react"
import { IntlProvider, type Messages, createTranslator } from "use-intl"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderWithRouter } from "~/src/platform/testing/lib/render"

import { MotionProvider } from "~/src/providers/motion-provider"

import { getTestMessages, matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { FEATURE_CATALOGUE, FEATURE_SOURCE } from "~/src/data/feature-catalogue"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { REPOSITORY_FACTS } from "~/src/lib/repository-facts"

import { FeaturesSection } from "~/src/presentation/components/custom/landing-page/sections/features-section"

import section from "~/messages/en-US/pages.landing.features.json"
import { ROUTES } from "~/src/routes"

const t = createTranslator<Messages>({ locale: I18N.DEFAULT_LOCALE, messages: getTestMessages(I18N.DEFAULT_LOCALE) })

const HIGHLIGHTS = FEATURE_CATALOGUE.flatMap(({ features, id: group }) =>
  features.filter(({ highlight }) => highlight).map(({ id, sources }) => ({ group, id, sources })),
)

beforeEach(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe = vi.fn()
      unobserve = vi.fn()
      disconnect = vi.fn()
    },
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe("the landing page's features section", () => {
  it("shows each group with its highlighted features, each labelled with where it lives, and links the full catalogue", () => {
    const { container } = renderWithRouter(
      <IntlProvider locale={I18N.DEFAULT_LOCALE} messages={getTestMessages(I18N.DEFAULT_LOCALE)} timeZone="UTC">
        <MotionProvider>
          <FeaturesSection />
        </MotionProvider>
      </IntlProvider>,
    )

    expect(container.querySelector(`#${MARKETING_SECTION_IDS.FEATURES}`)).toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 2, name: section.title })).toBeVisible()
    expect(screen.getAllByRole("heading", { level: 3 }).map(({ textContent }) => textContent)).toStrictEqual(
      FEATURE_CATALOGUE.map(({ id }) => t(`feature-catalogue.groups.${id}.title`)),
    )

    for (const { group, id, sources } of HIGHLIGHTS) {
      const feature = screen.getByText(matchedText(t(`feature-catalogue.groups.${group}.features.${id}`, REPOSITORY_FACTS)))
      const labels = [...(feature.nextElementSibling?.querySelectorAll("li") ?? [])].map(({ textContent }) => textContent)

      expect(labels).toStrictEqual(sources.map((source) => t(`feature-catalogue.sources.${source}`)))
    }

    expect(screen.getAllByText(t(`feature-catalogue.sources.${FEATURE_SOURCE.CLI}`)).length).toBeGreaterThan(0)
    expect(screen.getByRole("link", { name: section.all })).toHaveAttribute("href", ROUTES.FEATURES)
  })
})
