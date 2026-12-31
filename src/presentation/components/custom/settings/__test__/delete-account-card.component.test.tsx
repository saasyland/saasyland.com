import { act, screen, waitFor, within } from "@testing-library/react"
import type userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { createTranslator } from "use-intl"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { GITHUB_ACCOUNT } from "~/src/modules/account/__test__/fixtures/linked-accounts"
import type { requestAccountDeletionMutation } from "~/src/modules/user/use-cases/request-account-deletion"
import { USER } from "~/src/modules/user/user.constants"

import { renderSettings } from "~/src/presentation/components/custom/settings/__test__/fixtures"
import { ACCOUNT_DELETION_NOTICES } from "~/src/presentation/components/custom/settings/account-deletion-notices"
import { DeleteAccountCard } from "~/src/presentation/components/custom/settings/delete-account-card"

import authSecurityMessages from "~/messages/en-US/auth.security.json"
import authValidationsMessages from "~/messages/en-US/auth.validations.json"
import errorsMessages from "~/messages/en-US/errors.json"
import { ROUTES } from "~/src/routes"

type Requested = Awaited<ReturnType<NonNullable<typeof requestAccountDeletionMutation.mutationFn>>>

const requestDeletionMock = vi.hoisted(() => vi.fn<NonNullable<typeof requestAccountDeletionMutation.mutationFn>>())

vi.mock(import("~/src/modules/user/use-cases/request-account-deletion"), () => ({
  requestAccountDeletionMutation: { mutationFn: requestDeletionMock, mutationKey: USER.MUTATION_KEYS.REQUEST_ACCOUNT_DELETION },
}))

const labels = authSecurityMessages.delete
const PASSWORD = "SecretPass1!"
const REQUESTED: Requested = { message: "Verification email sent", success: true }

const t = createTranslator({
  locale: I18N.SUPPORTED_LOCALE.EN_US,
  messages: { auth: { security: authSecurityMessages } },
  namespace: "auth.security.delete",
  timeZone: I18N.DEFAULT_TIMEZONE,
})

const noticeText = (key: string): string => `What the ${key} notice says`

const sentMessage = (email: string): string => matchedText(t("sent", { email, hours: AUTH.EMAIL_LINK_LIFETIME_HOURS }))

const openDialog = async (user: ReturnType<typeof userEvent.setup>): Promise<HTMLElement> => {
  await user.click(screen.getByRole("button", { name: labels.start }))

  return screen.getByRole("dialog")
}

const sendWithPassword = async (user: ReturnType<typeof userEvent.setup>): Promise<HTMLElement> => {
  const dialog = await openDialog(user)
  await user.click(within(dialog).getByLabelText(labels.password))
  await user.paste(PASSWORD)
  await user.click(within(dialog).getByRole("button", { name: labels.send }))

  return dialog
}

beforeEach(() => {
  requestDeletionMock.mockReset().mockResolvedValue(REQUESTED)
  vi.spyOn(toast, "error").mockReturnValue(0)
  for (const notice of ACCOUNT_DELETION_NOTICES) {
    vi.spyOn(notice, "Notice").mockReturnValue(<li>{noticeText(notice.key)}</li>)
  }
})

describe("delete account card", () => {
  it("lists what deletion removes, then what each notice says about it", () => {
    renderSettings({ ui: <DeleteAccountCard /> })

    expect(screen.getByRole("heading", { name: labels.title })).toBeVisible()
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toStrictEqual([
      labels.consequences,
      ...ACCOUNT_DELETION_NOTICES.map(({ key }) => noticeText(key)),
    ])
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })

  it("tells an admin who can delete their account, with no consequences and no button", () => {
    renderSettings({ session: createAuthSessionFixture({ role: AUTH.ROLE.ADMIN }), ui: <DeleteAccountCard /> })

    expect(screen.getByRole("heading", { name: labels.title })).toBeVisible()
    expect(screen.getByText(labels.admin)).toBeVisible()
    expect(screen.queryByRole("listitem")).not.toBeInTheDocument()
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  it.each([AUTH.ROLE.CUSTOMER, AUTH.ROLE.EDITOR])("offers the deletion to the role %s", (role) => {
    renderSettings({ session: createAuthSessionFixture({ role }), ui: <DeleteAccountCard /> })

    expect(screen.getByRole("button", { name: labels.start })).toBeVisible()
    expect(screen.queryByText(labels.admin)).not.toBeInTheDocument()
  })

  it("asks for the password of an account that has one and emails the confirmation link", async () => {
    const session = createAuthSessionFixture()
    const { user } = renderSettings({ session, ui: <DeleteAccountCard /> })
    const dialog = await openDialog(user)

    expect(within(dialog).getByRole("heading", { name: labels.dialogTitle })).toBeVisible()
    expect(within(dialog).getByText(labels.dialogDescription)).toBeVisible()

    await user.click(within(dialog).getByRole("button", { name: labels.send }))

    await expect(within(dialog).findByText(authValidationsMessages.passwordRequired)).resolves.toBeVisible()
    expect(requestDeletionMock).not.toHaveBeenCalled()

    await user.click(within(dialog).getByLabelText(labels.password))
    await user.paste(PASSWORD)
    await user.click(within(dialog).getByRole("button", { name: labels.send }))

    await expect(screen.findByRole("status")).resolves.toHaveTextContent(sentMessage(session.user.email))
    expect(requestDeletionMock).toHaveBeenCalledExactlyOnceWith(
      { callbackURL: ROUTES.APP.SETTINGS.DELETE_ACCOUNT, password: PASSWORD },
      expect.anything(),
    )
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("asks an account that signs in only with a provider for no password", async () => {
    const { user } = renderSettings({ accounts: [GITHUB_ACCOUNT], ui: <DeleteAccountCard /> })
    const dialog = await openDialog(user)

    expect(within(dialog).queryByLabelText(labels.password)).not.toBeInTheDocument()

    await user.click(within(dialog).getByRole("button", { name: labels.send }))

    await expect(screen.findByRole("status")).resolves.toBeVisible()
    expect(requestDeletionMock).toHaveBeenCalledExactlyOnceWith({ callbackURL: ROUTES.APP.SETTINGS.DELETE_ACCOUNT }, expect.anything())
  })

  it("shows the request as under way until it settles", async () => {
    const pending = Promise.withResolvers<Requested>()
    requestDeletionMock.mockReturnValueOnce(pending.promise)
    const { user } = renderSettings({ ui: <DeleteAccountCard /> })
    const dialog = await sendWithPassword(user)

    await waitFor(() => {
      expect(within(dialog).getByRole("button", { name: labels.send })).toHaveAttribute("aria-disabled", "true")
    })
    await act(async () => {
      pending.resolve(REQUESTED)
      await pending.promise
    })

    await expect(screen.findByRole("status")).resolves.toBeVisible()
  })

  it("reports a failed request and keeps the dialog open", async () => {
    requestDeletionMock.mockRejectedValueOnce(new Error("Network unavailable"))
    const { user } = renderSettings({ ui: <DeleteAccountCard /> })
    const dialog = await sendWithPassword(user)

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(errorsMessages.codes.INTERNAL_ERROR)
    })

    expect(dialog).toBeVisible()
    expect(within(dialog).getByLabelText(labels.password)).toHaveValue(PASSWORD)
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })

  it("closes on cancel without sending anything", async () => {
    const { user } = renderSettings({ ui: <DeleteAccountCard /> })
    const dialog = await openDialog(user)
    await user.click(within(dialog).getByRole("button", { name: labels.cancel }))

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    })

    expect(requestDeletionMock).not.toHaveBeenCalled()
  })

  it("names no address when the session is gone", async () => {
    const { user } = renderSettings({ session: null, ui: <DeleteAccountCard /> })
    await sendWithPassword(user)

    await expect(screen.findByRole("status")).resolves.toHaveTextContent(sentMessage(""))
  })
})
