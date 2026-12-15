import { screen, waitFor } from "@testing-library/react"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { ACCOUNT_MUTATION_KEYS } from "~/src/modules/account/account.constants"
import type { updateUserMutation } from "~/src/modules/account/use-cases/update-user"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { renderSettings, settingsSession } from "~/src/presentation/components/custom/settings/__test__/fixtures"
import { NameCard } from "~/src/presentation/components/custom/settings/name-card"

import authSecurityMessages from "~/messages/en-US/auth.security.json"
import authValidationMessages from "~/messages/en-US/auth.validations.json"
import errorsMessages from "~/messages/en-US/errors.json"

const updateUserMock = vi.hoisted(() => vi.fn<NonNullable<typeof updateUserMutation.mutationFn>>())

vi.mock(import("~/src/modules/account/use-cases/update-user"), () => ({
  updateUserMutation: { mutationFn: updateUserMock, mutationKey: ACCOUNT_MUTATION_KEYS.UPDATE_USER },
}))

const labels = authSecurityMessages.name

beforeEach(() => {
  updateUserMock.mockReset().mockResolvedValue({ status: true })
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("name card", () => {
  it("saves a new name and refreshes the session", async () => {
    const session = settingsSession()
    const { invalidate, user } = renderSettings(<NameCard />, { session })
    const field = screen.getByRole("textbox", { name: labels.label })

    expect(screen.getByRole("heading", { name: labels.title })).toBeVisible()
    expect(field).toHaveValue(session.user.name)
    await user.clear(field)
    await user.type(field, "Ada Lovelace")
    await user.click(screen.getByRole("button", { name: labels.save }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(labels.saved)
    })
    expect(updateUserMock).toHaveBeenCalledExactlyOnceWith({ name: "Ada Lovelace" }, expect.anything())
    expect(invalidate).toHaveBeenCalledExactlyOnceWith({ queryKey: getCurrentSessionQuery.queryKey })
  })

  it("asks for a name before saving an empty one", async () => {
    const { user } = renderSettings(<NameCard />, { session: null })
    const field = screen.getByRole("textbox", { name: labels.label })

    expect(field).toHaveValue("")
    await user.click(screen.getByRole("button", { name: labels.save }))

    expect(await screen.findByText(authValidationMessages.nameRequired)).toBeVisible()
    expect(updateUserMock).not.toHaveBeenCalled()
  })

  it("reports a name that could not be saved", async () => {
    updateUserMock.mockRejectedValueOnce(new Error("Network unavailable"))
    const { invalidate, user } = renderSettings(<NameCard />)
    await user.click(screen.getByRole("button", { name: labels.save }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(errorsMessages.codes.INTERNAL_ERROR)
    })
    expect(invalidate).not.toHaveBeenCalled()
  })
})
