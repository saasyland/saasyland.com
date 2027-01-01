import { QueryClient } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import type { authClient } from "~/src/integrations/better-auth/auth.browser"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { AppError } from "~/src/modules/_core/utils/errors"

import { useSignInRequest } from "~/src/hooks/auth/use-sign-in-request"

import { createTestRouter } from "~/src/lib/testing/render/render"
import { TestMessages } from "~/src/lib/testing/render/test-messages"
import { TestProviders } from "~/src/lib/testing/render/test-providers"

import { ROUTES } from "~/src/routes"

const EMAIL = "ada@example.test"

const signInEmail = vi.hoisted(() => vi.fn<typeof authClient.signIn.email>())

vi.mock(import("~/src/integrations/better-auth/auth.browser"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, authClient: { ...actual.authClient, signIn: { ...actual.authClient.signIn, email: signInEmail } } }
})

describe(useSignInRequest, () => {
  it("opens the page that confirms the address when the address is what is missing", async () => {
    signInEmail.mockRejectedValue(new AppError(ERROR_CODES.EMAIL_NOT_VERIFIED))
    const queryClient = new QueryClient()
    const router = createTestRouter({ path: ROUTES.AUTH.SIGN_IN })
    const { result } = renderHook(() => useSignInRequest(), {
      wrapper: ({ children }) => (
        <TestProviders queryClient={queryClient} router={router}>
          <TestMessages>{children}</TestMessages>
        </TestProviders>
      ),
    })

    act(() => {
      result.current.mutate({ email: EMAIL, password: "correct horse battery" })
    })
    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })

    expect(router.state.location).toMatchObject({ pathname: ROUTES.AUTH.VERIFY_EMAIL, search: { email: EMAIL, unverified: true } })
  })
})
