import type { ComponentProps } from "react"

import { QueryClient } from "@tanstack/react-query"
import { act, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { createTranslator } from "use-intl"
import { IntlProvider } from "use-intl/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { getTestMessages, matchableText, matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import type { submitWithdrawalMutation } from "~/src/modules/withdrawal/use-cases/submit-withdrawal"
import { WITHDRAWAL } from "~/src/modules/withdrawal/withdrawal.constants"
import type { Withdrawal } from "~/src/modules/withdrawal/withdrawal.types"

import { renderWithRouter } from "~/src/lib/testing/render/render"

import { WithdrawalForm } from "~/src/presentation/components/custom/withdrawal/withdrawal-form"

import commonMessages from "~/messages/en-US/common.json"
import errorsMessages from "~/messages/en-US/errors.json"
import pageMessages from "~/messages/en-US/pages.withdrawal.json"
import validationMessages from "~/messages/en-US/withdrawal.validations.json"

const submitMock = vi.hoisted(() => vi.fn<NonNullable<typeof submitWithdrawalMutation.mutationFn>>())

vi.mock(import("~/src/modules/withdrawal/use-cases/submit-withdrawal"), () => ({
  submitWithdrawalMutation: { mutationFn: submitMock, mutationKey: WITHDRAWAL.MUTATION_KEYS.SUBMIT },
}))

const messages = getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)
const { form, receipt } = pageMessages
const SUBMITTED_AT = new Date("2026-11-12T12:00:00.000Z")
const STATEMENT = { email: "ada@example.test", name: "Ada Buyer", reference: "SAASY-0042" }

const t = createTranslator({
  formats: I18N.FORMATS,
  locale: I18N.SUPPORTED_LOCALE.EN_US,
  messages: pageMessages,
  timeZone: I18N.DEFAULT_TIMEZONE,
})
const dates = createTranslator({
  formats: I18N.FORMATS,
  locale: I18N.SUPPORTED_LOCALE.EN_US,
  messages: commonMessages,
  timeZone: I18N.DEFAULT_TIMEZONE,
})

const receiptOf = (acknowledged: boolean): Withdrawal["receipt"] => ({ ...STATEMENT, acknowledged, submittedAt: SUBMITTED_AT })

const renderForm = (props: ComponentProps<typeof WithdrawalForm> = {}) => {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false } } })
  const invalidate = vi.spyOn(queryClient, "invalidateQueries")
  renderWithRouter({
    queryClient,
    ui: (
      <IntlProvider formats={I18N.FORMATS} locale={I18N.SUPPORTED_LOCALE.EN_US} messages={messages} timeZone={I18N.DEFAULT_TIMEZONE}>
        <WithdrawalForm {...props} />
      </IntlProvider>
    ),
  })

  return { invalidate, user: userEvent.setup({ delay: null }) }
}

const field = (label: string): HTMLElement => screen.getByRole("textbox", { name: label })

const fill = async ({
  user,
  values,
}: {
  readonly user: ReturnType<typeof userEvent.setup>
  readonly values: typeof STATEMENT
}): Promise<void> => {
  await Array.fromAsync(
    [
      [form.name, values.name],
      [form.email, values.email],
      [form.reference, values.reference],
    ] as const,
    async ([label, value]) => {
      await user.click(field(label))
      await user.paste(value)
    },
  )
}

const confirm = (): HTMLElement => screen.getByRole("button", { name: form.confirm })

beforeEach(() => {
  submitMock.mockReset().mockResolvedValue(receiptOf(true))
  vi.spyOn(toast, "error").mockReturnValue(0)
})

describe("withdrawal form", () => {
  it("states the withdrawal, asks for the name, the address for the acknowledgement and the order, and confirms with the statutory label", () => {
    renderForm()

    expect(screen.getByText(form.statement)).toBeInTheDocument()
    expect(field(form.name)).toHaveAttribute("autocomplete", "name")
    expect(field(form.email)).toHaveAccessibleDescription(form.emailDescription)
    expect(field(form.reference)).toHaveAccessibleDescription(form.referenceDescription)
    expect(confirm()).toHaveTextContent("Confirm withdrawal")
  })

  it("sends the statement in the page's language and shows the receipt with its content, time and acknowledgement", async () => {
    const { user } = renderForm()
    await fill({ user, values: STATEMENT })
    await user.click(confirm())

    await expect(screen.findByRole("heading", { level: 3, name: receipt.title })).resolves.toHaveFocus()
    expect(submitMock).toHaveBeenCalledExactlyOnceWith({ ...STATEMENT, locale: I18N.SUPPORTED_LOCALE.EN_US }, expect.anything())

    const submittedAt = dates("dateTime", { value: SUBMITTED_AT })

    expect(screen.getByText(t("receipt.submittedAt", { submittedAt }))).toBeInTheDocument()

    for (const value of Object.values(STATEMENT)) {
      expect(screen.getByText(value, { selector: "dd" })).toBeInTheDocument()
    }

    expect(screen.getByText(t("receipt.acknowledged", { email: STATEMENT.email }))).toBeInTheDocument()

    const next = matchedText(t("receipt.next", { days: REFUND_TERMS.REIMBURSEMENT_DAYS }))

    expect(screen.getByText(next)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: form.confirm })).toBeNull()
  })

  it("says that the acknowledgement is still to come when it could not be emailed", async () => {
    submitMock.mockResolvedValue(receiptOf(false))
    const { user } = renderForm({ defaultValues: STATEMENT })
    await user.click(confirm())

    await expect(screen.findByText(t("receipt.unacknowledged", { email: STATEMENT.email }))).resolves.toBeInTheDocument()
  })

  it("starts from the account's details and refreshes the withdrawals of the account before it shows the receipt", async () => {
    const refreshed = Promise.withResolvers<undefined>()
    const { invalidate, user } = renderForm({ defaultValues: STATEMENT })
    invalidate.mockReturnValue(refreshed.promise)

    expect(field(form.name)).toHaveValue(STATEMENT.name)
    expect(field(form.email)).toHaveValue(STATEMENT.email)
    expect(field(form.reference)).toHaveValue(STATEMENT.reference)

    await user.click(confirm())

    await waitFor(() => {
      expect(invalidate).toHaveBeenCalledExactlyOnceWith({ queryKey: WITHDRAWAL.QUERY_KEYS.ALL })
    })

    expect(screen.queryByRole("heading", { level: 3, name: receipt.title })).toBeNull()

    await act(async () => {
      refreshed.resolve(undefined)
      await refreshed.promise
    })

    await expect(screen.findByRole("heading", { level: 3, name: receipt.title })).resolves.toBeInTheDocument()
  })

  it("names every missing or invalid detail and sends nothing", async () => {
    const { user } = renderForm()
    await user.click(field(form.email))
    await user.paste("ada")
    await user.click(confirm())

    await expect(screen.findByText(validationMessages.nameRequired)).resolves.toBeInTheDocument()
    expect(screen.getByText(validationMessages.emailInvalid)).toBeInTheDocument()
    expect(screen.getByText(validationMessages.referenceRequired)).toBeInTheDocument()
    expect(field(form.name)).toHaveFocus()
    expect(submitMock).not.toHaveBeenCalled()
  })

  it("names an order number that is too long", async () => {
    const { user } = renderForm({ defaultValues: { ...STATEMENT, reference: "x".repeat(WITHDRAWAL.LIMITS.referenceMaxLength + 1) } })
    await user.click(confirm())

    await expect(
      screen.findByText(
        matchableText({
          message: validationMessages.referenceMaxLength,
          values: { referenceMaxLength: WITHDRAWAL.LIMITS.referenceMaxLength },
        }),
      ),
    ).resolves.toBeInTheDocument()
  })

  it("keeps the statement on screen and says why when sending fails", async () => {
    submitMock.mockRejectedValue(new Error(ERROR_CODES.TOO_MANY_REQUESTS.code))
    const { user } = renderForm({ defaultValues: STATEMENT })
    await user.click(confirm())

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errorsMessages.codes.TOO_MANY_REQUESTS)
    })

    expect(field(form.name)).toHaveValue(STATEMENT.name)
  })
})
