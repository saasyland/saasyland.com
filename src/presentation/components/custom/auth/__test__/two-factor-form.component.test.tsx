import { act, screen, waitFor } from "@testing-library/react"
import userEvent, { type UserEvent } from "@testing-library/user-event"
import { toast } from "sonner"
import { IntlProvider } from "use-intl/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { currentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { TWO_FACTOR } from "~/src/modules/two-factor/two-factor.constants"
import type { verifyBackupCodeMutation } from "~/src/modules/two-factor/use-cases/verify-backup-code"
import type { verifyTotpMutation } from "~/src/modules/two-factor/use-cases/verify-totp"

import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { TwoFactorForm } from "~/src/presentation/components/custom/auth/two-factor-form"

import errorsMessages from "~/messages/en-US/errors.json"
import pagesAuthTwoFactorMessages from "~/messages/en-US/pages.auth.two-factor.json"
import { ROUTES } from "~/src/routes"

const verifyTotp = vi.hoisted(() => vi.fn<NonNullable<typeof verifyTotpMutation.mutationFn>>())
const verifyBackupCode = vi.hoisted(() => vi.fn<NonNullable<typeof verifyBackupCodeMutation.mutationFn>>())

vi.mock(import("~/src/modules/two-factor/use-cases/verify-totp"), () => ({
  verifyTotpMutation: { mutationFn: verifyTotp, mutationKey: TWO_FACTOR.MUTATION_KEYS.VERIFY_TOTP },
}))
vi.mock(import("~/src/modules/two-factor/use-cases/verify-backup-code"), () => ({
  verifyBackupCodeMutation: { mutationFn: verifyBackupCode, mutationKey: TWO_FACTOR.MUTATION_KEYS.VERIFY_BACKUP_CODE },
}))

const messages = getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)
const labels = pagesAuthTwoFactorMessages.form
const code = "123456"
const backupCode = "recover123"

const setup = () => {
  const router = createTestRouter({ path: ROUTES.AUTH.TWO_FACTOR })
  const navigate = vi.spyOn(router, "navigate").mockResolvedValue()
  const result = renderWithRouter({
    router,
    ui: (
      <IntlProvider locale={I18N.SUPPORTED_LOCALE.EN_US} messages={messages}>
        <TwoFactorForm />
      </IntlProvider>
    ),
  })
  result.queryClient.setQueryData(currentSessionQuery.queryKey, null)

  return { ...result, navigate, user: userEvent.setup({ delay: null }) }
}

beforeEach(() => {
  Object.defineProperty(document, "elementFromPoint", { configurable: true, value: () => null })
  vi.spyOn(toast, "error").mockReturnValue(0)
  vi.spyOn(toast, "success").mockReturnValue(0)
})

afterEach(() => {
  Reflect.deleteProperty(document, "elementFromPoint")
})

const METHODS = [
  { entry: code, field: labels.code, method: "totp", open: () => Promise.resolve(), verify: verifyTotp },
  {
    entry: backupCode,
    field: labels.backupCode,
    method: "backup",
    open: (user: UserEvent) => user.click(screen.getByRole("button", { name: labels.useBackupCode })),
    verify: verifyBackupCode,
  },
]

describe("two-factor verification", () => {
  it("switches between authenticator and recovery codes without submitting either form", async () => {
    const { user } = setup()

    expect(screen.getByLabelText(labels.code)).toHaveAttribute("autocomplete", "one-time-code")

    await user.click(screen.getByRole("button", { name: labels.useBackupCode }))

    expect(screen.getByLabelText(labels.backupCode)).toBeVisible()

    await user.click(screen.getByRole("button", { name: labels.useAuthenticator }))

    expect(screen.getByLabelText(labels.code)).toBeVisible()
    expect(verifyTotp).not.toHaveBeenCalled()
    expect(verifyBackupCode).not.toHaveBeenCalled()
  })

  it.each(METHODS)("validates $method input before calling the verification API", async ({ field, open }) => {
    const { user } = setup()
    await open(user)

    await user.click(screen.getByRole("button", { name: labels.submit }))

    await expect(screen.findByRole("alert")).resolves.toBeVisible()
    expect(screen.getByLabelText(field)).toHaveAttribute("aria-invalid", "true")
    expect(verifyTotp).not.toHaveBeenCalled()
    expect(verifyBackupCode).not.toHaveBeenCalled()
  })

  it.each(METHODS)(
    "keeps $method pending, then marks the cached session as old before redirecting after verification",
    async ({ entry, field, open, verify }) => {
      const request = Promise.withResolvers<Awaited<ReturnType<typeof verifyTotp>>>()
      verify.mockReturnValueOnce(request.promise)
      const { user, queryClient, navigate } = setup()
      await open(user)

      await user.type(screen.getByLabelText(field), entry)
      await user.tab()
      await user.click(screen.getByRole("button", { name: labels.submit }))

      expect(screen.getByRole("button", { name: labels.submitting })).toHaveAttribute("aria-disabled", "true")
      expect(verify).toHaveBeenCalledExactlyOnceWith({ code: entry }, expect.anything())
      expect(navigate).not.toHaveBeenCalled()

      await act(async () => {
        request.resolve({ token: "session-token", user: createAuthSessionFixture().user })
        await request.promise
      })
      await waitFor(() => {
        expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ replace: true, to: ROUTES.AUTH.CALLBACK }))
      })

      expect(queryClient.getQueryState(currentSessionQuery.queryKey)).toHaveProperty("isInvalidated", true)
      expect(toast.success).toHaveBeenCalledWith(labels.success)
    },
  )

  it.each(METHODS)("keeps $method verification available after a rejected code", async ({ entry, field, open, verify }) => {
    verify.mockRejectedValueOnce(new Error("Invalid verification code"))
    const { user, navigate } = setup()
    await open(user)

    await user.type(screen.getByLabelText(field), entry)
    await user.click(screen.getByRole("button", { name: labels.submit }))

    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(errorsMessages.codes.INTERNAL_ERROR)
    expect(toast.error).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: labels.submit })).toBeEnabled()
    expect(navigate).not.toHaveBeenCalled()
    expect(toast.success).not.toHaveBeenCalled()
  })
})
