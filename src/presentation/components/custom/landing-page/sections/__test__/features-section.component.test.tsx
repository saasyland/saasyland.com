import { cleanup, screen } from "@testing-library/react"
import { IntlProvider, type Messages, createTranslator } from "use-intl"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderWithRouter } from "~/src/platform/testing/lib/render"

import { MotionProvider } from "~/src/providers/motion-provider"

import { getTestMessages, matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import {
  FEATURE_CATALOGUE,
  FEATURE_GROUP_ANCHOR_PREFIX,
  FEATURE_SOURCE,
  FEATURE_SOURCES,
  type FeatureSource,
} from "~/src/data/feature-catalogue"
import { FEATURE_STATUS, MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { FeaturesSection } from "~/src/presentation/components/custom/landing-page/sections/features-section"

import section from "~/messages/en-US/pages.landing.features.json"
import { ROUTES } from "~/src/routes"

const t = createTranslator<Messages>({ locale: I18N.DEFAULT_LOCALE, messages: getTestMessages(I18N.DEFAULT_LOCALE) })

const markOf = (sources: readonly FeatureSource[]): FeatureSource =>
  sources.includes(FEATURE_SOURCE.CLI) ? FEATURE_SOURCE.CLI : FEATURE_SOURCE.SITE

const HIGHLIGHTS = FEATURE_CATALOGUE.flatMap(({ features, id: group }) =>
  features.filter(({ highlight }) => highlight).map(({ id, sources, status }) => ({ group, id, sources, status })),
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
  it("shows each group with its highlighted features, marks each with where you get it, explains the marks and links the full catalogue", () => {
    const { container } = renderWithRouter({
      ui: (
        <IntlProvider locale={I18N.DEFAULT_LOCALE} messages={getTestMessages(I18N.DEFAULT_LOCALE)} timeZone="UTC">
          <MotionProvider>
            <FeaturesSection />
          </MotionProvider>
        </IntlProvider>
      ),
    })

    expect(container.querySelector(`#${MARKETING_SECTION_IDS.FEATURES}`)).toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 2, name: section.title })).toBeVisible()
    expect(screen.getAllByRole("heading", { level: 3 }).map(({ textContent }) => textContent)).toStrictEqual(
      FEATURE_CATALOGUE.map(({ id }) => t(`feature-catalogue.groups.${id}.title`)),
    )

    for (const source of FEATURE_SOURCES) {
      expect(screen.getAllByText(t(`feature-catalogue.sources.${source}`)).some(({ tagName }) => tagName === "LI")).toBe(true)
    }

    for (const { group, id, sources, status } of HIGHLIGHTS) {
      const item = screen.getByText(matchedText(t(`feature-catalogue.groups.${group}.features.${id}`, REPOSITORY_FACTS))).closest("li")
      expect(item).toHaveTextContent(t(`feature-catalogue.sources.${markOf(sources)}`))
      expect(item?.textContent.includes(t("feature-catalogue.status.arriving"))).toBe(status === FEATURE_STATUS.ARRIVING)
      for (const other of FEATURE_SOURCES.filter((source) => source !== markOf(sources))) {
        expect(item).not.toHaveTextContent(t(`feature-catalogue.sources.${other}`))
      }
    }

    expect(screen.getByRole("link", { name: section.all })).toHaveAttribute("href", ROUTES.FEATURES)
  })

  it("links each group's card to that group's section of the features page", () => {
    renderWithRouter({
      ui: (
        <IntlProvider locale={I18N.DEFAULT_LOCALE} messages={getTestMessages(I18N.DEFAULT_LOCALE)} timeZone="UTC">
          <MotionProvider>
            <FeaturesSection />
          </MotionProvider>
        </IntlProvider>
      ),
    })

    for (const { id } of FEATURE_CATALOGUE) {
      const title = t(`feature-catalogue.groups.${id}.title`)
      expect(screen.getByRole("link", { name: title })).toHaveAttribute("href", `${ROUTES.FEATURES}#${FEATURE_GROUP_ANCHOR_PREFIX}${id}`)
    }
  })
})
