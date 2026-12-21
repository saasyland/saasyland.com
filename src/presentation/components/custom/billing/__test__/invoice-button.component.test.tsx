import { QueryClient, defaultScheduler, notifyManager } from "@tanstack/react-query"
import { act, cleanup, fireEvent, screen } from "@testing-library/react"
import { toast } from "sonner"
import { IntlProvider } from "use-intl/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { ORDER_INVOICE_POLL_ATTEMPTS, ORDER_INVOICE_POLL_MS, ORDER_INVOICE_STATUS } from "~/src/modules/order/order.constants"
import type { getCurrentOrderInvoice } from "~/src/modules/order/use-cases/get-current-order-invoice"
import type { requestCurrentOrderInvoice } from "~/src/modules/order/use-cases/request-current-order-invoice"

import { InvoiceButton } from "~/src/presentation/components/custom/billing/invoice-button"

import errorsMessages from "~/messages/en-US/errors.json"
import pagesBillingMessages from "~/messages/en-US/pages.billing.json"
import { ROUTES } from "~/src/routes"

const ORDER = { id: "ord_starter", invoiceNumber: "SAASY-0001" } as const
const INVOICE_URL = "#invoice"
const BUTTON_NAME = `Invoice ${ORDER.invoiceNumber}`
const { orders: ordersCopy } = pagesBillingMessages

const invoiceMock = vi.hoisted(() => vi.fn<() => ReturnType<typeof getCurrentOrderInvoice>>())
const requestMock = vi.hoisted(() => vi.fn<() => ReturnType<typeof requestCurrentOrderInvoice>>())

vi.mock(import("~/src/modules/order/use-cases/get-current-order-invoice"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, currentOrderInvoiceQuery: (input) => ({ ...actual.currentOrderInvoiceQuery(input), queryFn: invoiceMock }) }
})
vi.mock(import("~/src/modules/order/use-cases/request-current-order-invoice"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, requestCurrentOrderInvoiceMutation: { ...actual.requestCurrentOrderInvoiceMutation, mutationFn: requestMock } }
})

const renderButton = () => {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false } } })
  renderWithRouter({
    queryClient,
    router: createTestRouter({ path: ROUTES.APP.BILLING }),
    ui: (
      <IntlProvider locale="en-US" messages={getTestMessages("en-US")} timeZone="UTC">
        <InvoiceButton order={ORDER} />
      </IntlProvider>
    ),
  })
}

const advance = async (milliseconds: number): Promise<void> => {
  await act(() => vi.advanceTimersByTimeAsync(milliseconds))
}

const pressInvoice = async (): Promise<void> => {
  renderButton()
  await advance(0)
  fireEvent.click(screen.getByRole("button", { name: BUTTON_NAME }))
  await advance(0)
}

beforeEach(() => {
  vi.useFakeTimers()
  notifyManager.setScheduler(queueMicrotask)
  invoiceMock.mockReset().mockResolvedValue({ status: ORDER_INVOICE_STATUS.PENDING })
  requestMock.mockReset().mockResolvedValue({ status: ORDER_INVOICE_STATUS.ISSUED, url: INVOICE_URL })
  vi.spyOn(toast, "error").mockReturnValue(0)
  vi.spyOn(toast, "info").mockReturnValue(0)
})

afterEach(() => {
  cleanup()
  notifyManager.setScheduler(defaultScheduler)
  vi.useRealTimers()
  vi.restoreAllMocks()
  globalThis.history.replaceState({}, "", "/")
})

describe("the invoice button", () => {
  it("opens the invoice Polar has issued at once", async () => {
    await pressInvoice()

    expect(globalThis.location.hash).toBe(INVOICE_URL)
    expect(invoiceMock).not.toHaveBeenCalled()
  })

  it("asks Polar for an invoice it has not issued, waits while Polar generates it and then opens it", async () => {
    requestMock.mockResolvedValue({ status: ORDER_INVOICE_STATUS.GENERATING })

    await pressInvoice()

    expect(screen.getByRole("button", { name: BUTTON_NAME })).toBeDisabled()

    await advance(ORDER_INVOICE_POLL_MS)

    expect(invoiceMock).toHaveBeenCalledOnce()
    expect(globalThis.location.hash).toBe("")

    invoiceMock.mockResolvedValue({ status: ORDER_INVOICE_STATUS.ISSUED, url: INVOICE_URL })
    await advance(ORDER_INVOICE_POLL_MS)

    expect(globalThis.location.hash).toBe(INVOICE_URL)
    expect(invoiceMock).toHaveBeenCalledTimes(2)
    expect(screen.getByRole("button", { name: BUTTON_NAME })).toBeEnabled()
  })

  it("says to press again in a minute when Polar is still preparing the invoice after the last check", async () => {
    requestMock.mockResolvedValue({ status: ORDER_INVOICE_STATUS.GENERATING })

    await pressInvoice()
    await advance(ORDER_INVOICE_POLL_MS * ORDER_INVOICE_POLL_ATTEMPTS)

    expect(invoiceMock).toHaveBeenCalledTimes(ORDER_INVOICE_POLL_ATTEMPTS)
    expect(toast.info).toHaveBeenCalledWith(ordersCopy.invoiceGenerating)
    expect(globalThis.location.hash).toBe("")
    expect(screen.getByRole("button", { name: BUTTON_NAME })).toBeEnabled()

    await advance(ORDER_INVOICE_POLL_MS * ORDER_INVOICE_POLL_ATTEMPTS)

    expect(invoiceMock).toHaveBeenCalledTimes(ORDER_INVOICE_POLL_ATTEMPTS)
  })

  it("says where to add the billing name and address Polar needs before it issues an invoice", async () => {
    requestMock.mockResolvedValue({ status: ORDER_INVOICE_STATUS.MISSING_DETAILS })

    await pressInvoice()

    expect(toast.info).toHaveBeenCalledWith(ordersCopy.invoiceNeedsDetails)
    expect(invoiceMock).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: BUTTON_NAME })).toBeEnabled()
  })

  it("keeps the button busy while it asks Polar for the invoice", async () => {
    const asked = Promise.withResolvers<Awaited<ReturnType<typeof requestCurrentOrderInvoice>>>()
    requestMock.mockReturnValue(asked.promise)

    await pressInvoice()

    expect(screen.getByRole("button", { name: BUTTON_NAME })).toBeDisabled()

    asked.resolve({ status: ORDER_INVOICE_STATUS.MISSING_DETAILS })
    await advance(0)

    expect(screen.getByRole("button", { name: BUTTON_NAME })).toBeEnabled()
  })

  it("says so when the invoice cannot be requested", async () => {
    requestMock.mockRejectedValue(new Error("Polar unavailable"))

    await pressInvoice()

    expect(toast.error).toHaveBeenCalledWith(errorsMessages.codes.INTERNAL_ERROR)
    expect(screen.getByRole("button", { name: BUTTON_NAME })).toBeEnabled()
  })

  it("says so when Polar fails while it prepares the invoice, and frees the button", async () => {
    requestMock.mockResolvedValue({ status: ORDER_INVOICE_STATUS.GENERATING })
    invoiceMock.mockRejectedValue(new Error("Polar unavailable"))

    await pressInvoice()
    await advance(ORDER_INVOICE_POLL_MS)

    expect(toast.error).toHaveBeenCalledWith(errorsMessages.codes.INTERNAL_ERROR)
    expect(screen.getByRole("button", { name: BUTTON_NAME })).toBeEnabled()
  })
})
