import { screen } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { TESTING } from "~/src/modules/_core/constants/testing"

import { renderPage } from "~/src/lib/testing/render/page"

import authErrorsMessages from "~/messages/en-US/auth.errors.json"
import errorsMessages from "~/messages/en-US/errors.json"
import plAuthErrorsMessages from "~/messages/pl-PL/auth.errors.json"
import { ROUTES } from "~/src/routes"

describe("sign-in redirect errors", () => {
  it.each([
    [TESTING.OAUTH_REDIRECT_ERROR.ACCESS_DENIED, authErrorsMessages.ACCESS_DENIED],
    [TESTING.OAUTH_REDIRECT_ERROR.STATE_MISMATCH, errorsMessages.codes.INTERNAL_ERROR],
    [ERROR_CODES.BANNED_USER.code, authErrorsMessages.BANNED_USER],
    [TESTING.OAUTH_REDIRECT_ERROR.ACCOUNT_NOT_LINKED, authErrorsMessages.ACCOUNT_NOT_LINKED],
  ])("announces %s as translated copy", async (code, message) => {
    await renderPage({ path: `${ROUTES.AUTH.SIGN_IN}?error=${code}` })

    expect(screen.getByRole("alert")).toHaveTextContent(message)
  })

  it.each([
    [`${ERROR_CODES.BANNED_USER.code}&error_description=Call%20%2B1%20555%200100`, authErrorsMessages.BANNED_USER],
    ["Your%20account%20is%20locked.%20Call%20%2B1%20555%200100", errorsMessages.codes.INTERNAL_ERROR],
  ])("never shows the words of the address %s, which anyone can write", async (code, message) => {
    await renderPage({ path: `${ROUTES.AUTH.SIGN_IN}?error=${code}` })

    expect(screen.getByRole("alert")).toHaveTextContent(message)
    expect(screen.queryByText(/555 0100/u)).not.toBeInTheDocument()
  })

  it.each(["", "?error=", `?error=%5B%22${TESTING.OAUTH_REDIRECT_ERROR.ACCESS_DENIED}%22%5D`])(
    "shows no alert without an error code: %j",
    async (search) => {
      await renderPage({ path: `${ROUTES.AUTH.SIGN_IN}${search}` })

      expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    },
  )

  it("uses the visitor's locale", async () => {
    await renderPage({
      locale: I18N.SUPPORTED_LOCALE.PL_PL,
      path: `${ROUTES.AUTH.SIGN_IN}?error=${TESTING.OAUTH_REDIRECT_ERROR.ACCESS_DENIED}`,
    })

    expect(screen.getByRole("alert")).toHaveTextContent(plAuthErrorsMessages.ACCESS_DENIED)
  })

  it("leaves the other parameters of the address alone", async () => {
    const search = `?error=${TESTING.OAUTH_REDIRECT_ERROR.STATE_MISMATCH}&source=launch`
    const { router } = await renderPage({ path: `${ROUTES.AUTH.SIGN_IN}${search}` })

    expect(router.state.location.searchStr).toBe(search)
  })
})
