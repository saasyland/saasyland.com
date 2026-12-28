import type { ReactNode } from "react"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { TIME } from "~/src/modules/_core/constants/time"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { VERIFICATION } from "~/src/modules/verification/verification.constants"

import { useEmailLinkResend } from "~/src/hooks/auth/use-email-link-resend"

const INPUT = { email: "ada@example.com" }
const OTHER_INPUT = { email: "grace@example.com" }
const FIRST_REQUEST = new Date("2026-12-19T10:00:00.000Z")
const MINUTES_BETWEEN_REQUESTS = 10
const MINUTES_LEFT_IN_THE_HOUR = 30

interface Sent {
  readonly sent: true
}

const wrapper = ({ children }: { readonly children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
    <IntlProvider
      locale={I18N.SUPPORTED_LOCALE.EN_US}
      messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
      timeZone={I18N.DEFAULT_TIMEZONE}
    >
      {children}
    </IntlProvider>
  </QueryClientProvider>
)

const renderResend = () => {
  const mutationFn = vi.fn<(input: typeof INPUT) => Promise<Sent>>().mockResolvedValue({ sent: true })
  const { result } = renderHook(() => useEmailLinkResend({ mutationFn, mutationKey: VERIFICATION.MUTATION_KEYS.SEND_EMAIL }), { wrapper })

  const sendAndWait = async (input: typeof INPUT): Promise<void> => {
    act(() => {
      result.current.send(input)
    })
    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
    act(() => {
      vi.advanceTimersByTime(MINUTES_BETWEEN_REQUESTS * TIME.SECONDS_PER_MINUTE * TIME.MILLISECONDS_PER_SECOND)
    })
  }

  return { mutationFn, result, sendAndWait }
}

describe(useEmailLinkResend, () => {
  it("ignores another send while one is under way and during the cooldown that follows it", async () => {
    const request = Promise.withResolvers<Sent>()
    const mutationFn = vi.fn<(input: typeof INPUT) => Promise<Sent>>().mockReturnValue(request.promise)
    const { result } = renderHook(() => useEmailLinkResend({ mutationFn, mutationKey: VERIFICATION.MUTATION_KEYS.SEND_EMAIL }), { wrapper })

    act(() => {
      result.current.send(INPUT)
    })
    await waitFor(() => {
      expect(result.current.isPending).toBe(true)
    })
    act(() => {
      result.current.send(INPUT)
    })

    await act(async () => {
      request.resolve({ sent: true })
      await request.promise
    })
    await waitFor(() => {
      expect(result.current.outcome).toStrictEqual({ email: INPUT.email, status: VERIFICATION.RESEND.STATUS.SENT })
    })

    expect(result.current.cooldownSeconds).toBe(VERIFICATION.RESEND.COOLDOWN_SECONDS)

    act(() => {
      result.current.send(INPUT)
    })

    expect(mutationFn).toHaveBeenCalledOnce()
  })

  it("holds back a request once this page has asked for the hourly number of links to the address, and says when to try again", async () => {
    vi.useFakeTimers({ now: FIRST_REQUEST, shouldAdvanceTime: true })
    const { mutationFn, result, sendAndWait } = renderResend()

    await Array.fromAsync({ length: RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.max }, () => sendAndWait(INPUT))

    act(() => {
      result.current.send({ email: ` ${INPUT.email.toUpperCase()} ` })
    })

    expect(mutationFn).toHaveBeenCalledTimes(RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.max)
    expect(result.current.outcome).toStrictEqual({
      retryAt: new Date(FIRST_REQUEST.getTime() + TIME.MILLISECONDS_PER_HOUR),
      status: VERIFICATION.RESEND.STATUS.LIMITED,
    })

    await waitFor(() => {
      expect(result.current.cooldownSeconds).toBe(MINUTES_LEFT_IN_THE_HOUR * TIME.SECONDS_PER_MINUTE)
    })
  })

  it("keeps sending to another address, and to the same one once its first request is an hour old", async () => {
    vi.useFakeTimers({ now: FIRST_REQUEST, shouldAdvanceTime: true })
    const { mutationFn, result, sendAndWait } = renderResend()

    await Array.fromAsync({ length: RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.max }, () => sendAndWait(INPUT))

    await sendAndWait(OTHER_INPUT)
    act(() => {
      vi.setSystemTime(FIRST_REQUEST.getTime() + TIME.MILLISECONDS_PER_HOUR + TIME.MILLISECONDS_PER_SECOND)
    })
    await sendAndWait(INPUT)

    expect(mutationFn.mock.calls.map(([input]) => input)).toStrictEqual([INPUT, INPUT, INPUT, OTHER_INPUT, INPUT])
    expect(result.current.outcome).toStrictEqual({ email: INPUT.email, status: VERIFICATION.RESEND.STATUS.SENT })
  })
})
