import { API_ENDPOINT } from "@saasyland/stack/api"
import { screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"
import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import { formattedText, matchedText, testTranslator } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { CLI } from "~/src/modules/_core/constants/cli"
import { FEATURE } from "~/src/modules/_core/constants/feature"
import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { SIDEBAR } from "~/src/modules/_core/constants/sidebar"
import type { Feature } from "~/src/modules/_core/types/feature"

import { renderPage } from "~/src/lib/testing/render/page"

import affiliates from "~/messages/en-US/pages.legal.affiliates.json"
import licence from "~/messages/en-US/pages.legal.licence.json"
import privacy from "~/messages/en-US/pages.legal.privacy.json"
import refunds from "~/messages/en-US/pages.legal.refunds.json"
import terms from "~/messages/en-US/pages.legal.terms.json"
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const affiliateProgram = vi.hoisted(() => vi.fn<() => Feature["status"]>())

vi.mock(import("~/src/integrations/affonso/affonso.constants"), async (importOriginal) => {
  const constants = await importOriginal()

  return { AFFONSO: Object.defineProperty(constants.AFFONSO, "PROGRAM", { get: affiliateProgram }) }
})

const { AFFILIATES, LICENCE, PRIVACY, REFUNDS, TERMS } = NAMESPACES.PAGES.LEGAL

const DOCUMENTS = [
  { messages: affiliates, namespace: AFFILIATES, path: ROUTES.AFFILIATES, program: FEATURE.STATUS.ARRIVING },
  { messages: affiliates, namespace: AFFILIATES, path: ROUTES.AFFILIATES, program: FEATURE.STATUS.AVAILABLE },
  { messages: licence, namespace: LICENCE, path: ROUTES.LICENCE, program: FEATURE.STATUS.ARRIVING },
  { messages: privacy, namespace: PRIVACY, path: ROUTES.PRIVACY, program: FEATURE.STATUS.ARRIVING },
  { messages: privacy, namespace: PRIVACY, path: ROUTES.PRIVACY, program: FEATURE.STATUS.AVAILABLE },
  { messages: refunds, namespace: REFUNDS, path: ROUTES.REFUNDS, program: FEATURE.STATUS.ARRIVING },
  { messages: terms, namespace: TERMS, path: ROUTES.TERMS, program: FEATURE.STATUS.ARRIVING },
]

const PORTAL_HOST = new URL(AFFONSO.PORTAL_URL).host

const VALUES = {
  ...CLI.GENERATION_VALUES,
  commission: AFFONSO.TERMS.COMMISSION_PERCENT,
  cookieDays: AFFONSO.TERMS.COOKIE_DAYS,
  days: REFUND_TERMS.WITHDRAWAL_DAYS,
  email: CONTACT_EMAIL,
  gridDays: TABLE.COOKIE.DAYS,
  holdDays: AFFONSO.TERMS.HOLD_DAYS,
  link: (chunks: string) => chunks,
  portal: PORTAL_HOST,
  sidebarDays: SIDEBAR.COOKIE.DAYS,
  withdrawal: (chunks: string) => chunks,
}

describe.each(I18N.SUPPORTED_LOCALES)("the legal documents in %s", (locale) => {
  const minimumPayout = new Intl.NumberFormat(locale, {
    currency: AFFONSO.TERMS.PAYOUT_CURRENCY,
    maximumFractionDigits: 0,
    style: "currency",
  }).format(AFFONSO.TERMS.MINIMUM_PAYOUT)

  it.each(DOCUMENTS)("shows $path complete while the affiliate programme is $program", async ({ messages, namespace, path, program }) => {
    affiliateProgram.mockReturnValue(program)
    const t = testTranslator({ locale, namespace })
    const values = { ...VALUES, minimumPayout, program }
    const lead = t.markup("description", values)
    const lastUpdated = t("lastUpdated")

    await renderPage({ locale, path })
    const main = within(screen.getByRole("main"))
    const headings = main.getAllByRole("heading", { level: 2 })
    const sections = Object.keys(messages.sections)

    expect(main.getByRole("heading", { level: 1 }).textContent).toBe(t("title"))
    expect(main.getByText(matchedText(lead))).toBeVisible()
    expect(main.getByText(matchedText(lastUpdated))).toBeVisible()
    expect(headings.map((heading) => heading.textContent)).toStrictEqual(sections.map((id) => t(`sections.${id}.title`)))
    expect(headings.map((heading) => heading.nextElementSibling?.textContent)).toStrictEqual(
      sections.map((id) => t.markup(`sections.${id}.body`, values)),
    )
    expect(screen.getByRole("main")).toHaveTextContent(CONTACT_EMAIL)
  })

  it("sends partners to the partner portal while the affiliate programme is open", async () => {
    affiliateProgram.mockReturnValue(FEATURE.STATUS.AVAILABLE)

    await renderPage({ locale, path: ROUTES.AFFILIATES })

    expect(screen.getByRole("link", { name: PORTAL_HOST })).toHaveAttribute("href", AFFONSO.PORTAL_URL)
  })

  it("leaves the partner portal out while the affiliate programme is arriving", async () => {
    affiliateProgram.mockReturnValue(FEATURE.STATUS.ARRIVING)

    await renderPage({ locale, path: ROUTES.AFFILIATES })

    expect(screen.queryByRole("link", { name: PORTAL_HOST })).toBeNull()
  })

  it.each([
    { message: "description", namespace: AFFILIATES },
    { message: "sections.join.body", namespace: AFFILIATES },
    { message: "sections.cookies.body", namespace: PRIVACY },
  ])("tells an open affiliate programme from an arriving one in $message of $namespace", ({ message, namespace }) => {
    const t = testTranslator({ locale, namespace })

    expect(t.markup(message, { ...VALUES, program: FEATURE.STATUS.ARRIVING })).not.toBe(
      t.markup(message, { ...VALUES, program: FEATURE.STATUS.AVAILABLE }),
    )
  })
})

const CLI_REQUEST_COPY = {
  activate: {
    cliVersion: "the CLI version",
    kind: "whether the activation is for a machine or for CI",
    label: "the label is your computer's host name, or in CI the name of the CI provider and of the repository",
    platform: "its operating system",
  },
  bundle: { answers: "the answers that describe your project's stack", version: "that release's version" },
} as const

describe("the text of the legal pages", () => {
  it("names in the privacy policy every field the CLI sends when it activates a key or downloads templates", () => {
    const body = formattedText({ message: privacy.sections.collection.body, values: { program: FEATURE.STATUS.AVAILABLE } })

    expect(new Set(Object.keys(API_ENDPOINT.ACTIVATE.request.shape.body.shape))).toStrictEqual(
      new Set(Object.keys(CLI_REQUEST_COPY.activate)),
    )
    expect(new Set(Object.keys(API_ENDPOINT.BUNDLE.request.shape.body.shape))).toStrictEqual(new Set(Object.keys(CLI_REQUEST_COPY.bundle)))

    for (const phrase of [...Object.values(CLI_REQUEST_COPY.activate), ...Object.values(CLI_REQUEST_COPY.bundle)]) {
      expect(body).toContain(phrase)
    }
  })
})
