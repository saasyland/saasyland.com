import { screen } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { renderPage } from "~/src/lib/testing/render/page"

import authErrorsMessages from "~/messages/en-US/auth.errors.json"
import plAuthErrorsMessages from "~/messages/pl-PL/auth.errors.json"
import { ROUTES } from "~/src/routes"

describe("sign-in redirect errors", () => {
  it.each([
    ["access_denied", authErrorsMessages.signInCancelled],
    ["state_mismatch", authErrorsMessages.socialSignInFailed],
    ["BANNED_USER", authErrorsMessages.accountSuspended],
    ["account_not_linked", authErrorsMessages.accountNotLinked],
  ])("announces %s as translated copy", async (code, message) => {
    await renderPage({ path: `${ROUTES.AUTH.SIGN_IN}?error=${code}` })

    expect(screen.getByRole("alert")).toHaveTextContent(message)
  })

  it.each([
    ["BANNED_USER&error_description=Call%20%2B1%20555%200100", authErrorsMessages.accountSuspended],
    ["Your%20account%20is%20locked.%20Call%20%2B1%20555%200100", authErrorsMessages.unknownError],
  ])("never shows the words of the address %s, which anyone can write", async (code, message) => {
    await renderPage({ path: `${ROUTES.AUTH.SIGN_IN}?error=${code}` })

    expect(screen.getByRole("alert")).toHaveTextContent(message)
    expect(screen.queryByText(/555 0100/u)).not.toBeInTheDocument()
  })

  it.each(["", "?error=", "?error=%5B%22access_denied%22%5D"])("shows no alert without an error code: %j", async (search) => {
    await renderPage({ path: `${ROUTES.AUTH.SIGN_IN}${search}` })

    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })

  it("uses the visitor's locale", async () => {
    await renderPage({ locale: I18N.SUPPORTED_LOCALE.PL_PL, path: `${ROUTES.AUTH.SIGN_IN}?error=access_denied` })

    expect(screen.getByRole("alert")).toHaveTextContent(plAuthErrorsMessages.signInCancelled)
  })

  it("leaves the other parameters of the address alone", async () => {
    const { router } = await renderPage({ path: `${ROUTES.AUTH.SIGN_IN}?error=state_mismatch&source=launch` })

    expect(router.state.location.searchStr).toBe("?error=state_mismatch&source=launch")
  })
})
