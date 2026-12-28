import { QueryClient } from "@tanstack/react-query"
import { act, screen, waitFor, within } from "@testing-library/react"
import userEvent, { type UserEvent } from "@testing-library/user-event"
import { toast } from "sonner"
import { IntlProvider } from "use-intl/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { getNewsletterSubscriptionQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-newsletter-subscription"
import type { subscribeToNewsletterMutation } from "~/src/modules/newsletter-subscriber/use-cases/subscribe-to-newsletter"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { fill } from "~/src/lib/testing/lib/fill"
import { renderWithRouter } from "~/src/lib/testing/render/render"

import { NewsletterForm } from "~/src/presentation/components/custom/newsletter/newsletter-form"

import authValidationMessages from "~/messages/en-US/auth.validations.json"
import formMessages from "~/messages/en-US/components.custom.newsletter-form.json"
import spinnerMessages from "~/messages/en-US/components.shadcn.spinner.json"
import errorsMessages from "~/messages/en-US/errors.json"

const subscribeMock = vi.hoisted(() => vi.fn<NonNullable<typeof subscribeToNewsletterMutation.mutationFn>>())
const messages = getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)
const TEST_EMAIL = "reader@example.com"

vi.mock(import("~/src/modules/newsletter-subscriber/use-cases/subscribe-to-newsletter"), () => ({
  subscribeToNewsletterMutation: {
    mutationFn: subscribeMock,
    mutationKey: NEWSLETTER_SUBSCRIBER.MUTATION_KEYS.SUBSCRIBE,
  },
}))

const renderForm = () => {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false } } })
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture())
  queryClient.setQueryData(getNewsletterSubscriptionQuery.queryKey, { isSubscribed: false })
  renderWithRouter({
    queryClient,
    ui: (
      <IntlProvider locale={I18N.SUPPORTED_LOCALE.EN_US} messages={messages}>
        <NewsletterForm />
      </IntlProvider>
    ),
  })

  return { queryClient, user: userEvent.setup({ delay: null }) }
}

beforeEach(() => {
  subscribeMock.mockReset()
  subscribeMock.mockResolvedValue({ status: NEWSLETTER_SUBSCRIBER.SUBSCRIPTION_RESULT.CONFIRMATION_SENT })
  vi.spyOn(toast, "error").mockReturnValue(0)
})

describe("newsletter form", () => {
  it("invalidates the newsletter subscription after success without invalidating the session", async () => {
    const { queryClient, user } = renderForm()
    await fill({ field: screen.getByRole("textbox", { name: formMessages.label }), text: TEST_EMAIL, user })
    await user.click(screen.getByRole("button", { name: formMessages.button }))

    await expect(screen.findByText(formMessages.confirmationSent, { exact: true })).resolves.toHaveRole("status")
    expect(subscribeMock).toHaveBeenCalledExactlyOnceWith({ email: TEST_EMAIL, locale: I18N.SUPPORTED_LOCALE.EN_US }, expect.anything())
    expect(queryClient.getQueryState(getNewsletterSubscriptionQuery.queryKey)?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState(getCurrentSessionQuery.queryKey)?.isInvalidated).toBe(false)
    expect(screen.getByRole("textbox", { name: formMessages.label })).toHaveValue("")
  })

  it("preserves both caches and the entered email when subscribing fails", async () => {
    subscribeMock.mockRejectedValue(new Error("Email delivery failed"))
    const { queryClient, user } = renderForm()
    await fill({ field: screen.getByRole("textbox", { name: formMessages.label }), text: TEST_EMAIL, user })
    await user.click(screen.getByRole("button", { name: formMessages.button }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errorsMessages.codes.INTERNAL_ERROR)
    })

    expect(queryClient.getQueryState(getNewsletterSubscriptionQuery.queryKey)?.isInvalidated).toBe(false)
    expect(queryClient.getQueryState(getCurrentSessionQuery.queryKey)?.isInvalidated).toBe(false)
    expect(screen.getByRole("textbox", { name: formMessages.label })).toHaveValue(TEST_EMAIL)
  })

  it("locks the form and shows progress until the subscription request finishes", async () => {
    const pending = Promise.withResolvers<Awaited<ReturnType<typeof subscribeMock>>>()
    subscribeMock.mockReturnValueOnce(pending.promise)
    const { user } = renderForm()
    const field = screen.getByRole("textbox", { name: formMessages.label })
    const submit = screen.getByRole("button", { name: formMessages.button })
    await fill({ field, text: TEST_EMAIL, user })
    await user.click(submit)

    expect(submit).toHaveTextContent(formMessages.submitting)
    expect(submit).toHaveAttribute("aria-disabled", "true")
    expect(within(submit).getByRole("status", { name: spinnerMessages.loading })).toBeInTheDocument()
    expect(field).toBeDisabled()

    await user.click(submit)

    expect(subscribeMock).toHaveBeenCalledOnce()

    await act(async () => {
      pending.resolve({ status: NEWSLETTER_SUBSCRIBER.SUBSCRIPTION_RESULT.CONFIRMATION_SENT })
      await pending.promise
    })
    await waitFor(() => {
      expect(submit).toHaveTextContent(formMessages.button)
    })

    expect(submit).not.toHaveAttribute("aria-disabled")
    expect(within(submit).queryByRole("status")).not.toBeInTheDocument()
    expect(field).toBeEnabled()
    expect(screen.getByText(formMessages.confirmationSent, { exact: true })).toBeVisible()
  })

  it.each([
    { submit: (user: UserEvent): Promise<void> => user.keyboard("{Enter}"), way: "Enter" },
    {
      submit: (user: UserEvent): Promise<void> => user.click(screen.getByRole("button", { name: formMessages.button })),
      way: "the button",
    },
  ])("moves focus to the confirmation of a sign-up sent with $way, so leaving the emptied field shows no error", async ({ submit }) => {
    const { user } = renderForm()
    const field = screen.getByRole("textbox", { name: formMessages.label })
    await fill({ field, text: TEST_EMAIL, user })
    await submit(user)

    const confirmation = await screen.findByText(formMessages.confirmationSent, { exact: true })
    await waitFor(() => {
      expect(field).toHaveValue("")
    })

    expect(confirmation).toHaveFocus()

    await user.click(document.body)

    expect(field).toHaveAttribute("aria-invalid", "false")
    expect(screen.queryByText(authValidationMessages.emailInvalid)).not.toBeInTheDocument()
  })

  it("withdraws a confirmation when the next sign-up fails", async () => {
    const { user } = renderForm()
    const field = screen.getByRole("textbox", { name: formMessages.label })
    await fill({ field, text: TEST_EMAIL, user })
    await user.keyboard("{Enter}")

    await expect(screen.findByText(formMessages.confirmationSent, { exact: true })).resolves.toBeVisible()

    subscribeMock.mockRejectedValueOnce(new Error("Email delivery failed"))
    await fill({ field, text: TEST_EMAIL, user })
    await user.keyboard("{Enter}")

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errorsMessages.codes.INTERNAL_ERROR)
    })

    expect(screen.queryByText(formMessages.confirmationSent, { exact: true })).not.toBeInTheDocument()
  })

  it("shows the localized validation error without subscribing when the email is invalid", async () => {
    const { user } = renderForm()
    const field = screen.getByRole("textbox", { name: formMessages.label })
    await fill({ field, text: "not-an-email", user })
    await user.click(screen.getByRole("button", { name: formMessages.button }))

    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(authValidationMessages.emailInvalid)
    expect(field).toHaveAttribute("aria-invalid", "true")
    expect(subscribeMock).not.toHaveBeenCalled()
  })
})
