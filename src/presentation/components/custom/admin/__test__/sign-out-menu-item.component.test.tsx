import { act, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { Menu } from "react-aria-components"
import { toast } from "sonner"
import { IntlProvider } from "use-intl/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ACCOUNT } from "~/src/modules/account/account.constants"
import type { signOutUserMutation } from "~/src/modules/account/use-cases/sign-out-user"
import { currentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { present } from "~/src/lib/testing/lib/present"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { SignOutMenuItem } from "~/src/presentation/components/custom/admin/sign-out-menu-item"

import authSessionMessages from "~/messages/en-US/auth.session.json"
import { ROUTES } from "~/src/routes"

type SignOut = NonNullable<typeof signOutUserMutation.mutationFn>

const signOut = vi.hoisted(() => vi.fn<SignOut>())
vi.mock(import("~/src/modules/account/use-cases/sign-out-user"), () => ({
  signOutUserMutation: { mutationFn: signOut, mutationKey: ACCOUNT.MUTATION_KEYS.SIGN_OUT },
}))

const messages = getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)
const labels = authSessionMessages

beforeEach(() => {
  signOut.mockReset()
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
  vi.spyOn(toast, "dismiss").mockReturnValue(0)
})

const renderSignOut = () => {
  const router = createTestRouter()
  const navigate = vi.spyOn(router, "navigate").mockResolvedValue()
  const result = renderWithRouter({
    router,
    ui: (
      <IntlProvider locale={I18N.SUPPORTED_LOCALE.EN_US} messages={messages}>
        <Menu aria-label="Account">
          <SignOutMenuItem />
        </Menu>
      </IntlProvider>
    ),
  })
  result.queryClient.setQueryData(currentSessionQuery.queryKey, createAuthSessionFixture())

  return { ...result, navigate, user: userEvent.setup({ delay: null }) }
}

describe("sign out", () => {
  it("disables repeat requests, dismisses the workspace's toasts, marks the session as old and replaces history with sign in", async () => {
    const pending = Promise.withResolvers<Awaited<ReturnType<SignOut>>>()
    signOut.mockReturnValueOnce(pending.promise)
    const { navigate, queryClient, user } = renderSignOut()
    await user.click(screen.getByRole("menuitem", { name: labels.signOut }))
    const pendingItem = await screen.findByRole("menuitem", { name: labels.signingOut })

    expect(pendingItem).toHaveAttribute("aria-disabled", "true")

    await user.click(pendingItem)

    expect(signOut).toHaveBeenCalledOnce()

    await act(async () => {
      pending.resolve({ redirect: undefined, success: true, url: undefined })
      await pending.promise
    })
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(labels.signedOut)
    })

    expect(navigate).toHaveBeenCalledExactlyOnceWith({ replace: true, to: ROUTES.AUTH.SIGN_IN })
    expect(queryClient.getQueryState(currentSessionQuery.queryKey)).toHaveProperty("isInvalidated", true)
    expect(toast.dismiss).toHaveBeenCalledOnce()
    expect(vi.mocked(toast.dismiss).mock.invocationCallOrder[0]).toBeLessThan(present(vi.mocked(toast.success).mock.invocationCallOrder[0]))
  })

  it("keeps the current page and cache intact when sign out fails", async () => {
    signOut.mockRejectedValueOnce(new Error("Connection lost"))
    const { navigate, queryClient, user } = renderSignOut()
    await user.click(screen.getByRole("menuitem", { name: labels.signOut }))
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledOnce()
    })

    expect(screen.getByRole("menuitem", { name: labels.signOut })).not.toHaveAttribute("aria-disabled", "true")
    expect(navigate).not.toHaveBeenCalled()
    expect(toast.dismiss).not.toHaveBeenCalled()
    expect(queryClient.getQueryState(currentSessionQuery.queryKey)).toHaveProperty("isInvalidated", false)
  })
})
