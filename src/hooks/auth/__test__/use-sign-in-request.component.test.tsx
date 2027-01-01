import { QueryClient } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import type { signIn } from "~/src/integrations/better-auth/auth.client"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"

import { useSignInRequest } from "~/src/hooks/auth/use-sign-in-request"

import { createTestRouter } from "~/src/lib/testing/render/render"
import { TestMessages } from "~/src/lib/testing/render/test-messages"
import { TestProviders } from "~/src/lib/testing/render/test-providers"

import { ROUTES } from "~/src/routes"

const EMAIL = "ada@example.test"

const signInEmail = vi.hoisted(() => vi.fn<typeof signIn.email>())

vi.mock(import("~/src/integrations/better-auth/auth.client"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, signIn: { ...actual.signIn, email: signInEmail } }
})

describe(useSignInRequest, () => {
  it("shows no failure on the way to the page that confirms the address, which says what is missing", async () => {
    signInEmail.mockResolvedValue({
      data: null,
      error: { ...ERROR_CODES.EMAIL_NOT_VERIFIED, status: HTTP.STATUS.FORBIDDEN, statusText: "Forbidden" },
    })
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
      result.current.request.mutate({ email: EMAIL, password: "correct horse battery" })
    })
    await waitFor(() => {
      expect(result.current.request.isSuccess).toBe(true)
    })

    expect(result.current.failure).toBeUndefined()
    expect(router.state.location).toMatchObject({ pathname: ROUTES.AUTH.VERIFY_EMAIL, search: { email: EMAIL, unverified: true } })
  })
})
