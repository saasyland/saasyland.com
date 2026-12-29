import { screen, waitFor, within } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { getNavigationLabel, getTestMessages, testTranslator } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { SITE_NAVIGATION } from "~/src/modules/_core/constants/site-navigation"
import { SESSION } from "~/src/modules/session/session.constants"
import type { getCurrentSession } from "~/src/modules/session/use-cases/get-current-session"

import { present } from "~/src/lib/testing/lib/present"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { Footer } from "~/src/presentation/components/custom/navigation/footer"

import footerMessages from "~/messages/en-US/components.custom.footer.json"
import newsletterFormMessages from "~/messages/en-US/components.custom.newsletter-form.json"
import navigationAuthMessages from "~/messages/en-US/navigation.auth.json"
import { APP_FOUNDED_YEAR, APP_GITHUB_URL, APP_INSTAGRAM_URL, CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const pageLabel = getNavigationLabel(I18N.SUPPORTED_LOCALE.EN_US)

const facts = vi.hoisted(() => ({ buildYear: 0 }))

const sessionRequest = vi.hoisted(() => vi.fn<typeof getCurrentSession>())

vi.mock(import("~/src/modules/session/use-cases/get-current-session"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, getCurrentSessionQuery: { ...actual.getCurrentSessionQuery, queryFn: sessionRequest } }
})

vi.mock(import("~/src/modules/_core/constants/repository-facts"), async (importOriginal) => {
  const { REPOSITORY_FACTS } = await importOriginal()

  return { REPOSITORY_FACTS: Object.assign(facts, REPOSITORY_FACTS) }
})

const renderFooter = (path: string = ROUTES.HOME) =>
  renderWithRouter({
    router: createTestRouter({ path }),
    ui: (
      <IntlProvider
        locale={I18N.SUPPORTED_LOCALE.EN_US}
        messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
        <Footer />
      </IntlProvider>
    ),
  })

const columnLinks = (name: string): (string | null)[] => {
  const heading = screen.getByRole("heading", { level: 3, name })

  return within(present(heading.parentElement))
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"))
}

const footerText = testTranslator({ locale: I18N.SUPPORTED_LOCALE.EN_US, namespace: NAMESPACES.COMPONENTS.CUSTOM.FOOTER })

const currentPages = (): string[] =>
  within(screen.getByRole("contentinfo"))
    .queryAllByRole("link", { current: "page" })
    .map((link) => link.textContent)

describe("marketing footer", () => {
  it("links landing sections, pages, every legal document, contact and language selection", () => {
    renderFooter()
    const footer = screen.getByRole("contentinfo")
    const hrefs = within(footer)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"))

    expect(hrefs).toStrictEqual(
      expect.arrayContaining([
        "/#foundation",
        "/#pricing",
        "/#faq",
        ROUTES.DOCS.INDEX,
        ROUTES.BLOG.INDEX,
        ROUTES.AFFILIATES,
        ROUTES.AUTH.SIGN_IN,
        ROUTES.PRIVACY,
        ROUTES.TERMS,
        ROUTES.REFUNDS,
        ROUTES.LICENCE,
      ]),
    )
    expect(within(footer).getByRole("link", { name: CONTACT_EMAIL })).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`)
    expect(within(footer).getByRole("textbox", { name: newsletterFormMessages.label })).toHaveAttribute("type", "email")
    expect(within(footer).getByRole("link", { hidden: true, name: "Polski" })).toHaveAttribute("hreflang", I18N.SUPPORTED_LOCALE.PL_PL)
  })

  it.each([
    { href: APP_GITHUB_URL, name: footerMessages.links.github },
    { href: APP_INSTAGRAM_URL, name: footerMessages.links.instagram },
  ])("links $name in a new tab without a referrer", ({ href, name }) => {
    renderFooter()
    const link = within(screen.getByRole("contentinfo")).getByRole("link", { name })

    expect(link).toHaveAttribute("href", href)
    expect(link).toHaveAttribute("target", "_blank")
    expect(link).toHaveAttribute("rel", "noreferrer")
  })

  it.each(SITE_NAVIGATION.FOOTER.filter(({ sections }) => !sections))(
    "lists the $key links under their heading in their order",
    ({ key, links }) => {
      renderFooter()

      expect(columnLinks(footerText(`columns.${key}`))).toStrictEqual(links.map(({ to }) => to))
    },
  )

  it("lists the sections of the home page above the other links of the product column", () => {
    renderFooter()

    expect(columnLinks(footerMessages.columns.product)).toStrictEqual([
      "/#foundation",
      "/#pricing",
      "/#faq",
      ...SITE_NAVIGATION.FOOTER.filter(({ sections }) => sections).flatMap(({ links }) => links.map(({ to }) => to)),
    ])
  })

  it("marks no landing section current on the rest of the home page", () => {
    renderFooter(ROUTES.HOME)

    expect(currentPages()).toStrictEqual([])
  })

  it.each(SITE_NAVIGATION.FOOTER.flatMap(({ sections = [] }) => sections))(
    "marks only the %s link current on its own section",
    (section) => {
      renderFooter(`${ROUTES.HOME}#${section}`)

      expect(currentPages()).toStrictEqual([footerText(`links.${section}`)])
    },
  )

  it("marks the page the visitor is on", () => {
    renderFooter(ROUTES.LICENCE)
    const licence = SITE_NAVIGATION.FOOTER.flatMap(({ links }) => links).filter(({ to }) => to === ROUTES.LICENCE)

    expect(currentPages()).toStrictEqual(licence.map((link) => pageLabel(link)))
  })

  it.each([
    { expected: String(APP_FOUNDED_YEAR), year: APP_FOUNDED_YEAR },
    { expected: `${APP_FOUNDED_YEAR}–2030`, year: 2030 },
  ])("ends the copyright in the year the site was built, $year", ({ year, expected }) => {
    facts.buildYear = year
    renderFooter()

    expect(screen.getByRole("contentinfo")).toHaveTextContent(expected)
  })
})

const footerLink = (href: string): HTMLElement | undefined =>
  within(screen.getByRole("contentinfo"))
    .getAllByRole("link")
    .find((link) => link.getAttribute("href") === href)

describe("the footer for a signed-in visitor", () => {
  afterEach(() => {
    document.documentElement.removeAttribute(SESSION.ATTRIBUTE)
  })

  it.each([
    { role: AUTH.ROLE.CUSTOMER, workspace: ROUTES.APP.INDEX },
    { role: AUTH.ROLE.ADMIN, workspace: ROUTES.ADMIN.INDEX },
  ])("leads a $role from its account link to $workspace instead of sign-in", async ({ role, workspace }) => {
    document.documentElement.setAttribute(SESSION.ATTRIBUTE, "")
    sessionRequest.mockResolvedValue(createAuthSessionFixture({ role }))
    renderFooter()

    await waitFor(() => {
      expect(footerLink(workspace)).toHaveTextContent(`${navigationAuthMessages.footer.signIn}${navigationAuthMessages.footer.account}`)
    })

    expect(footerLink(ROUTES.AUTH.SIGN_IN)).toBeUndefined()
  })

  it("keeps the same link while the session loads, so a press that starts on it still lands on it", async () => {
    document.documentElement.setAttribute(SESSION.ATTRIBUTE, "")
    const session = Promise.withResolvers<ReturnType<typeof createAuthSessionFixture>>()
    sessionRequest.mockReturnValue(session.promise)
    renderFooter()
    const signIn = footerLink(ROUTES.AUTH.SIGN_IN)
    session.resolve(createAuthSessionFixture())

    await waitFor(() => {
      expect(footerLink(ROUTES.APP.INDEX)).toBe(signIn)
    })
  })
})
