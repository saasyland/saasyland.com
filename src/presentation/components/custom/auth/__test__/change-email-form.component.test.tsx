import { QueryClient } from "@tanstack/react-query"
import { act, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { IntlProvider } from "use-intl/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { formattedText, getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { SETTINGS } from "~/src/modules/_core/constants/settings"
import { ACCOUNT } from "~/src/modules/account/account.constants"
import type { changeEmailMutation } from "~/src/modules/account/use-cases/change-email"
import { type getCurrentSession, getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { ChangeEmailForm } from "~/src/presentation/components/custom/auth/change-email-form"

import changeEmailMessages from "~/messages/en-US/components.custom.change-email-form.json"
import errorsMessages from "~/messages/en-US/errors.json"
import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

type Changed = Awaited<ReturnType<NonNullable<typeof changeEmailMutation.mutationFn>>>

const sessionRequest = vi.hoisted(() => vi.fn<typeof getCurrentSession>())
const changeEmailMock = vi.hoisted(() => vi.fn<NonNullable<typeof changeEmailMutation.mutationFn>>())

vi.mock(import("~/src/modules/session/use-cases/get-current-session"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, getCurrentSessionQuery: { ...actual.getCurrentSessionQuery, queryFn: sessionRequest } }
})
vi.mock(import("~/src/modules/account/use-cases/change-email"), () => ({
  changeEmailMutation: { mutationFn: changeEmailMock, mutationKey: ACCOUNT.MUTATION_KEYS.CHANGE_EMAIL },
}))

const messages = getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)
const NEW_EMAIL = "new@example.com"
const CHANGED: Changed = { status: true }
const SETTINGS_PAGE = `${ROUTES.APP.SETTINGS.INDEX}?tab=${SETTINGS.TAB.PROFILE}`

const renderForm = ({
  path = SETTINGS_PAGE,
  session,
}: {
  readonly path?: string
  readonly session: ReturnType<typeof createAuthSessionFixture> | null
}) => {
  const onDone = vi.fn<() => void>()
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false } } })
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, session)
  renderWithRouter({
    queryClient,
    router: createTestRouter({ path, routeTree }),
    ui: (
      <IntlProvider locale={I18N.SUPPORTED_LOCALE.EN_US} messages={messages} timeZone={I18N.DEFAULT_TIMEZONE}>
        <ChangeEmailForm onDone={onDone} />
      </IntlProvider>
    ),
  })

  return { onDone, user: userEvent.setup({ delay: null }) }
}

const submit = async (user: ReturnType<typeof userEvent.setup>): Promise<void> => {
  await user.click(screen.getByRole("textbox", { name: changeEmailMessages.label }))
  await user.paste(NEW_EMAIL)
  await user.click(screen.getByRole("button", { name: changeEmailMessages.submit }))
}

beforeEach(() => {
  sessionRequest.mockReset().mockResolvedValue(createAuthSessionFixture({ email: NEW_EMAIL, emailVerified: false }))
  changeEmailMock.mockReset().mockResolvedValue(CHANGED)
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

describe("changing a verified address", () => {
  it("asks the current address to confirm, returning to the current page", async () => {
    const session = createAuthSessionFixture()
    const { onDone, user } = renderForm({ session })
    await submit(user)

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })

    expect(changeEmailMock).toHaveBeenCalledExactlyOnceWith(
      { callbackURL: `${ROUTES.AUTH.CALLBACK}?redirect=${encodeURIComponent(SETTINGS_PAGE)}`, newEmail: NEW_EMAIL },
      expect.anything(),
    )
    expect(toast.success).toHaveBeenCalledExactlyOnceWith(
      formattedText({ message: changeEmailMessages.confirmationSent, values: { email: session.user.email, newEmail: NEW_EMAIL } }),
    )
    expect(sessionRequest).not.toHaveBeenCalled()
  })

  it("shows the request as under way until it settles", async () => {
    const pending = Promise.withResolvers<Changed>()
    changeEmailMock.mockReturnValueOnce(pending.promise)
    const { onDone, user } = renderForm({ session: createAuthSessionFixture() })
    await submit(user)

    const submitting = await screen.findByRole("button", { name: changeEmailMessages.submitting })

    expect(submitting).toHaveAttribute("aria-disabled", "true")
    expect(submitting.querySelector(".animate-spin")).toBeInTheDocument()

    await act(async () => {
      pending.resolve(CHANGED)
      await pending.promise
    })

    expect(onDone).toHaveBeenCalledOnce()
  })

  it("keeps the form open when the request fails", async () => {
    changeEmailMock.mockRejectedValueOnce(new Error("Unavailable"))
    const { onDone, user } = renderForm({ session: createAuthSessionFixture() })
    await submit(user)

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(errorsMessages.codes.INTERNAL_ERROR)
    })

    expect(onDone).not.toHaveBeenCalled()
    expect(screen.getByRole("textbox", { name: changeEmailMessages.label })).toHaveValue(NEW_EMAIL)
  })
})

describe("changing an unverified address", () => {
  it("moves the account at once and keeps the page's own redirect in the link", async () => {
    const { onDone, user } = renderForm({
      path: `${ROUTES.AUTH.VERIFY_EMAIL}?redirect=${ROUTES.APP.INDEX}`,
      session: createAuthSessionFixture({ emailVerified: false }),
    })
    await submit(user)

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })

    expect(changeEmailMock).toHaveBeenCalledExactlyOnceWith(
      { callbackURL: `${ROUTES.AUTH.CALLBACK}?redirect=${encodeURIComponent(ROUTES.APP.INDEX)}`, newEmail: NEW_EMAIL },
      expect.anything(),
    )
    expect(toast.success).toHaveBeenCalledExactlyOnceWith(
      formattedText({ message: changeEmailMessages.changed, values: { email: NEW_EMAIL } }),
    )
  })

  it("says the move failed when the session is gone afterwards", async () => {
    sessionRequest.mockResolvedValueOnce(null)
    const { onDone, user } = renderForm({ session: null })
    await submit(user)

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(
        formattedText({ message: changeEmailMessages.unchanged, values: { email: NEW_EMAIL } }),
      )
    })

    expect(changeEmailMock).toHaveBeenCalledExactlyOnceWith({ callbackURL: ROUTES.AUTH.CALLBACK, newEmail: NEW_EMAIL }, expect.anything())
    expect(onDone).not.toHaveBeenCalled()
  })
})
