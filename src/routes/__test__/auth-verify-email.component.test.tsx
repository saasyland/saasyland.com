import { act, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { sendVerificationEmailMutation } from "~/src/modules/verification/use-cases/send-verification-email"

import { seedApp } from "~/src/routes/__test__/data/app-pages"

import { createPage, leafMatch, openPage } from "~/src/lib/testing/lib/page"
import { present } from "~/src/lib/testing/lib/present"
import { renderPage } from "~/src/lib/testing/render/page"

import gateMessages from "~/messages/en-US/auth.gate.json"
import verifyEmailMessages from "~/messages/en-US/pages.auth.verify-email.json"
import { ROUTES } from "~/src/routes"

const PAGE = ROUTES.AUTH.VERIFY_EMAIL
const EMAIL = "person@example.com"

const confirmationOf = async (search: string): Promise<URL> => {
  const router = createPage({ path: `${PAGE}?${search}` })
  const navigate = vi.spyOn(router, "navigate").mockResolvedValue()
  await router.load()

  expect(navigate).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ reloadDocument: true, replace: true }))

  const [[destination] = []] = navigate.mock.calls

  return new URL(present(destination?.href), "https://example.com")
}

describe("the link that confirms an address", () => {
  it("hands its token to Better Auth, which returns to this page", async () => {
    const confirmation = await confirmationOf("token=token%2Bwith%26symbols")

    expect(confirmation.pathname).toBe(ROUTES.API.AUTH.VERIFY_EMAIL)
    expect(confirmation.searchParams.get("token")).toBe("token+with&symbols")
    expect(confirmation.searchParams.get("callbackURL")).toBe(`${PAGE}?verified=true`)
  })

  it("carries the address its token names and the return path, so an expired link can offer a new one", async () => {
    const payload = btoa(`{"email":"${EMAIL}"}`).replaceAll("=", "")
    const confirmation = await confirmationOf(`token=header.${payload}.signature&redirect=%2Fapp`)

    expect(confirmation.searchParams.get("callbackURL")).toBe(`${PAGE}?email=person%40example.com&verified=true&redirect=%2Fapp`)
  })

  it("keeps its token when the page is only loaded ahead of a visit", async () => {
    const { router } = await renderPage({ path: ROUTES.PRIVACY })
    const navigate = vi.spyOn(router, "navigate")
    const matches = await act(() => router.preloadRoute({ search: { token: "verification-token" }, to: PAGE }))

    expect(matches?.at(-1)).toMatchObject({ routeId: PAGE, status: "success" })
    expect(navigate).not.toHaveBeenCalled()
    expect(router.state.location.pathname).toBe(ROUTES.PRIVACY)
  })
})

describe("the page that asks to confirm an address", () => {
  it("greets a new account beside the form", async () => {
    await renderPage({ path: PAGE })

    expect(screen.getByText(gateMessages.signUpHeadline)).toBeInTheDocument()
  })

  it.each([
    {
      search: "email=4&error=false&token=%7B%7D&verified=false",
      values: { email: undefined, error: undefined, token: undefined, verified: false },
    },
    { search: "email=person%40&verified=true", values: { email: undefined, verified: true } },
    { search: "email=person%40example.com&error=expired&verified=true", values: { email: EMAIL, error: "expired", verified: true } },
  ])("takes from its address only values it can use: $search", async ({ search, values }) => {
    const router = await openPage({ path: `${PAGE}?${search}` })

    expect(leafMatch(router).search).toStrictEqual(values)
  })

  it("tells a signed-out visitor whose link was already used that the address is confirmed", async () => {
    const { router } = await renderPage({ path: `${PAGE}?verified=true&email=person%40example.com` })

    expect(screen.getByRole("heading", { level: 1, name: verifyEmailMessages.confirmed.title })).toBeVisible()
    expect(router.state.location.pathname).toBe(PAGE)
  })

  it("sends a customer whose address is confirmed to their workspace", async () => {
    vi.spyOn(getCurrentSessionQuery, "queryFn").mockResolvedValue(createAuthSessionFixture())
    const { router } = await renderPage({ account: {}, path: `${PAGE}?verified=true`, seed: seedApp })

    expect(router.state.location.pathname).toBe(ROUTES.APP.INDEX)
  })

  it("keeps a signed-in customer whose address is not confirmed yet", async () => {
    vi.spyOn(getCurrentSessionQuery, "queryFn").mockResolvedValue(createAuthSessionFixture({ emailVerified: false }))
    const { router } = await renderPage({ account: { emailVerified: false }, path: PAGE })

    expect(router.state.location.pathname).toBe(PAGE)
  })

  it("offers a new link after a rejected one", async () => {
    const sendLink = vi.spyOn(sendVerificationEmailMutation, "mutationFn").mockResolvedValue({ sent: true })
    const { router, user } = await renderPage({ path: `${PAGE}?verified=true&error=expired&email=person%40example.com` })

    expect(screen.getByRole("heading", { level: 1, name: verifyEmailMessages.invalid.title })).toBeVisible()
    expect(router.state.location.pathname).toBe(PAGE)
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: verifyEmailMessages.invalid.send }))

    await waitFor(() => {
      expect(sendLink).toHaveBeenCalledExactlyOnceWith({ callbackURL: ROUTES.AUTH.CALLBACK, email: EMAIL }, expect.anything())
    })
  })
})
