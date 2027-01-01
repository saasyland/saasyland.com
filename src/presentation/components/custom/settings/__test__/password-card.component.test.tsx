import { act, screen, waitFor } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { formattedText, matchableText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { CREDENTIAL_ACCOUNT, GITHUB_ACCOUNT, GOOGLE_ACCOUNT } from "~/src/modules/account/__test__/fixtures/linked-accounts"
import { ACCOUNT } from "~/src/modules/account/account.constants"
import type { changePasswordMutation } from "~/src/modules/account/use-cases/change-password"
import type { setPasswordMutation } from "~/src/modules/account/use-cases/set-password"
import { SESSION } from "~/src/modules/session/session.constants"

import { fill } from "~/src/lib/testing/lib/fill"

import { renderSettings } from "~/src/presentation/components/custom/settings/__test__/fixtures"
import { PasswordCard } from "~/src/presentation/components/custom/settings/password-card"

import authSecurityMessages from "~/messages/en-US/auth.security.json"
import authValidationsMessages from "~/messages/en-US/auth.validations.json"
import errorsMessages from "~/messages/en-US/errors.json"

const changePasswordMock = vi.hoisted(() => vi.fn<NonNullable<typeof changePasswordMutation.mutationFn>>())
const setPasswordMock = vi.hoisted(() => vi.fn<NonNullable<typeof setPasswordMutation.mutationFn>>())

vi.mock(import("~/src/modules/account/use-cases/change-password"), () => ({
  changePasswordMutation: { mutationFn: changePasswordMock, mutationKey: ACCOUNT.MUTATION_KEYS.CHANGE_PASSWORD },
}))
vi.mock(import("~/src/modules/account/use-cases/set-password"), () => ({
  setPasswordMutation: { mutationFn: setPasswordMock, mutationKey: ACCOUNT.MUTATION_KEYS.SET_PASSWORD },
}))

const labels = authSecurityMessages.password
const CURRENT_PASSWORD = "OldPassword1!"
const NEW_PASSWORD = "NewPassword1!"
const PASSWORD_CHANGED = { token: "session-token", user: createAuthSessionFixture().user }
const PASSWORD_SAVED = { status: true } satisfies Awaited<ReturnType<typeof setPasswordMock>>

const fillPasswords = async ({
  newPassword = NEW_PASSWORD,
  user,
}: {
  readonly newPassword?: string
  readonly user: ReturnType<typeof renderSettings>["user"]
}): Promise<void> => {
  await fill({ field: screen.getByLabelText(labels.current), text: CURRENT_PASSWORD, user })
  await fill({ field: screen.getByLabelText(labels.new), text: newPassword, user })
}

const expectPasswordsRefreshed = (invalidate: ReturnType<typeof renderSettings>["invalidate"]): void => {
  expect(invalidate).toHaveBeenCalledTimes(2)
  expect(invalidate).toHaveBeenCalledWith({ queryKey: SESSION.QUERY_KEYS.ALL })
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ACCOUNT.QUERY_KEYS.ALL })
}

beforeEach(() => {
  changePasswordMock.mockReset()
  setPasswordMock.mockReset().mockResolvedValue(PASSWORD_SAVED)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

describe("changing the password of an account that has one", () => {
  it("waits for the change, signs out the other devices, refreshes sessions and accounts and clears the fields", async () => {
    const pending = Promise.withResolvers<typeof PASSWORD_CHANGED>()
    changePasswordMock.mockReturnValueOnce(pending.promise)
    const { invalidate, user } = renderSettings({ ui: <PasswordCard /> })

    expect(screen.getByRole("heading", { name: labels.title })).toBeVisible()
    expect(screen.getByText(labels.description)).toBeVisible()

    await fillPasswords({ user })
    const button = screen.getByRole("button", { name: labels.update })
    await user.click(button)
    await waitFor(() => {
      expect(button).toHaveAttribute("aria-disabled", "true")
    })

    expect(changePasswordMock).toHaveBeenCalledWith({ currentPassword: CURRENT_PASSWORD, newPassword: NEW_PASSWORD }, expect.anything())

    await act(async () => {
      pending.resolve(PASSWORD_CHANGED)
      await pending.promise
    })

    await expect(screen.findByText(labels.updated, { exact: true })).resolves.toHaveRole("status")

    expectPasswordsRefreshed(invalidate)

    expect(screen.getByLabelText(labels.current)).toHaveValue("")
    expect(screen.getByLabelText(labels.new)).toHaveValue("")
  })

  it("moves focus to the confirmation of a changed password, so leaving the emptied fields shows no error", async () => {
    changePasswordMock.mockResolvedValueOnce(PASSWORD_CHANGED)
    const { user } = renderSettings({ ui: <PasswordCard /> })
    await user.type(screen.getByLabelText(labels.current), CURRENT_PASSWORD)
    await user.type(screen.getByLabelText(labels.new), `${NEW_PASSWORD}{Enter}`)

    const confirmation = await screen.findByText(labels.updated, { exact: true })
    await waitFor(() => {
      expect(screen.getByLabelText(labels.new)).toHaveValue("")
    })

    expect(confirmation).toHaveFocus()

    await user.click(document.body)

    expect(screen.getByLabelText(labels.current)).toHaveAttribute("aria-invalid", "false")
    expect(screen.getByLabelText(labels.new)).toHaveAttribute("aria-invalid", "false")
  })

  it("keeps the passwords to retry when the request fails", async () => {
    changePasswordMock.mockRejectedValueOnce(new Error("Network unavailable"))
    const { invalidate, user } = renderSettings({ ui: <PasswordCard /> })
    await fillPasswords({ user })
    await user.click(screen.getByRole("button", { name: labels.update }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errorsMessages.codes.INTERNAL_ERROR)
    })

    expect(screen.getByLabelText(labels.new)).toHaveValue(NEW_PASSWORD)
    expect(screen.getByRole("button", { name: labels.update })).toBeEnabled()
    expect(invalidate).not.toHaveBeenCalled()
  })

  it("rejects a new password that is too short before calling the server", async () => {
    const { user } = renderSettings({ ui: <PasswordCard /> })
    await fillPasswords({ newPassword: "short", user })
    await user.click(screen.getByRole("button", { name: labels.update }))

    const newPassword = screen.getByLabelText(labels.new)
    await waitFor(() => {
      expect(newPassword).toHaveAttribute("aria-invalid", "true")
    })

    expect(newPassword).toHaveFocus()

    const tooShort = matchableText({
      message: authValidationsMessages.passwordMinLength,
      values: { passwordMinLength: AUTH.LIMITS.passwordMinLength },
    })

    expect(screen.getByText(tooShort)).toHaveAttribute("id", "newPassword-error")
    expect(changePasswordMock).not.toHaveBeenCalled()
  })

  it("shows a password found in a known data breach on the new password field and focuses it", async () => {
    changePasswordMock.mockRejectedValueOnce(new Error(ERROR_CODES.PASSWORD_COMPROMISED.code))
    const { user } = renderSettings({ ui: <PasswordCard /> })
    await fillPasswords({ user })
    await user.click(screen.getByRole("button", { name: labels.update }))

    const newPassword = screen.getByLabelText(labels.new)
    await waitFor(() => {
      expect(screen.getByText(authValidationsMessages.passwordCompromised)).toHaveAttribute("id", "newPassword-error")
    })

    expect(newPassword).toHaveAttribute("aria-invalid", "true")
    expect(newPassword).toHaveFocus()
    expect(toast.error).not.toHaveBeenCalled()

    await user.type(newPassword, "?")

    expect(screen.queryByText(authValidationsMessages.passwordCompromised)).not.toBeInTheDocument()
    expect(newPassword).toHaveAttribute("aria-invalid", "false")
  })
})

describe("setting a password on an account that signs in with a provider", () => {
  it.each([
    { accounts: [GITHUB_ACCOUNT], providers: "GitHub" },
    { accounts: [GITHUB_ACCOUNT, GOOGLE_ACCOUNT], providers: "GitHub and Google" },
  ])("names $providers and asks only for the new password", ({ accounts, providers }) => {
    renderSettings({ accounts, ui: <PasswordCard /> })

    expect(screen.getByRole("heading", { name: labels.setTitle })).toBeVisible()
    expect(screen.getByText(formattedText({ message: labels.setDescription, values: { providers } }))).toBeVisible()
    expect(screen.queryByLabelText(labels.current)).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: labels.update })).not.toBeInTheDocument()
  })

  it("sets the password, refreshes sessions and accounts and clears the field", async () => {
    const pending = Promise.withResolvers<typeof PASSWORD_SAVED>()
    setPasswordMock.mockReturnValueOnce(pending.promise)
    const { invalidate, user } = renderSettings({ accounts: [GITHUB_ACCOUNT], ui: <PasswordCard /> })
    await fill({ field: screen.getByLabelText(labels.new), text: NEW_PASSWORD, user })
    const button = screen.getByRole("button", { name: labels.set })
    await user.click(button)
    await waitFor(() => {
      expect(button).toHaveAttribute("aria-disabled", "true")
    })

    expect(setPasswordMock).toHaveBeenCalledExactlyOnceWith({ newPassword: NEW_PASSWORD }, expect.anything())

    await act(async () => {
      pending.resolve(PASSWORD_SAVED)
      await pending.promise
    })

    await expect(screen.findByText(labels.added, { exact: true })).resolves.toHaveFocus()

    expectPasswordsRefreshed(invalidate)

    expect(screen.getByLabelText(labels.new)).toHaveValue("")
  })

  it("keeps the password to retry when setting it fails", async () => {
    setPasswordMock.mockRejectedValueOnce(new Error("Network unavailable"))
    const { invalidate, user } = renderSettings({ accounts: [GITHUB_ACCOUNT], ui: <PasswordCard /> })
    await fill({ field: screen.getByLabelText(labels.new), text: NEW_PASSWORD, user })
    await user.click(screen.getByRole("button", { name: labels.set }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errorsMessages.codes.INTERNAL_ERROR)
    })

    expect(screen.getByLabelText(labels.new)).toHaveValue(NEW_PASSWORD)
    expect(invalidate).not.toHaveBeenCalled()
  })

  it("shows a breached password on the field instead of a toast", async () => {
    setPasswordMock.mockRejectedValueOnce(new Error(ERROR_CODES.PASSWORD_COMPROMISED.code))
    const { user } = renderSettings({ accounts: [GITHUB_ACCOUNT], ui: <PasswordCard /> })
    await fill({ field: screen.getByLabelText(labels.new), text: NEW_PASSWORD, user })
    await user.click(screen.getByRole("button", { name: labels.set }))

    await waitFor(() => {
      expect(screen.getByText(authValidationsMessages.passwordCompromised)).toHaveAttribute("id", "newPassword-error")
    })

    expect(screen.getByLabelText(labels.new)).toHaveFocus()
    expect(toast.error).not.toHaveBeenCalled()
  })
})

describe("password card", () => {
  it("treats an account with a password and a provider as one that has a password", () => {
    renderSettings({ accounts: [GITHUB_ACCOUNT, CREDENTIAL_ACCOUNT], ui: <PasswordCard /> })

    expect(screen.getByRole("heading", { name: labels.title })).toBeVisible()
    expect(screen.getByLabelText(labels.current)).toBeVisible()
  })
})
