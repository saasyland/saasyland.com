import { screen, waitFor } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"

import { ACCOUNT } from "~/src/modules/account/account.constants"
import type { changeNameMutation } from "~/src/modules/account/use-cases/change-name"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { renderSettings } from "~/src/presentation/components/custom/settings/__test__/fixtures"
import { NameCard } from "~/src/presentation/components/custom/settings/name-card"

import authSecurityMessages from "~/messages/en-US/auth.security.json"
import authValidationMessages from "~/messages/en-US/auth.validations.json"
import errorsMessages from "~/messages/en-US/errors.json"

const changeNameMock = vi.hoisted(() => vi.fn<NonNullable<typeof changeNameMutation.mutationFn>>())

vi.mock(import("~/src/modules/account/use-cases/change-name"), () => ({
  changeNameMutation: { mutationFn: changeNameMock, mutationKey: ACCOUNT.MUTATION_KEYS.CHANGE_NAME },
}))

const labels = authSecurityMessages.name

beforeEach(() => {
  changeNameMock.mockReset().mockResolvedValue({ status: true })
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

describe("name card", () => {
  it("saves a new name and refreshes the session", async () => {
    const session = createAuthSessionFixture()
    const { invalidate, user } = renderSettings({ session, ui: <NameCard /> })
    const field = screen.getByRole("textbox", { name: labels.label })

    expect(screen.getByRole("heading", { name: labels.title })).toBeVisible()
    expect(field).toHaveValue(session.user.name)

    await user.clear(field)
    await user.type(field, "Ada Lovelace")
    await user.click(screen.getByRole("button", { name: labels.save }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(labels.saved)
    })

    expect(changeNameMock).toHaveBeenCalledExactlyOnceWith({ name: "Ada Lovelace" }, expect.anything())
    expect(invalidate).toHaveBeenCalledExactlyOnceWith({ queryKey: getCurrentSessionQuery.queryKey })
  })

  it("asks for a name before saving an empty one", async () => {
    const { user } = renderSettings({ session: null, ui: <NameCard /> })
    const field = screen.getByRole("textbox", { name: labels.label })

    expect(field).toHaveValue("")

    await user.click(screen.getByRole("button", { name: labels.save }))

    await expect(screen.findByText(authValidationMessages.nameRequired)).resolves.toBeVisible()
    expect(changeNameMock).not.toHaveBeenCalled()
  })

  it("reports a name that could not be saved", async () => {
    changeNameMock.mockRejectedValueOnce(new Error("Network unavailable"))
    const { invalidate, user } = renderSettings({ ui: <NameCard /> })
    await user.click(screen.getByRole("button", { name: labels.save }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(errorsMessages.codes.INTERNAL_ERROR)
    })

    expect(invalidate).not.toHaveBeenCalled()
  })
})
