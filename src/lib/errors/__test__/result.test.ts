import { isNotFound, isRedirect, notFound, redirect } from "@tanstack/react-router"
import { describe, expect, expectTypeOf, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import type { Result } from "~/src/modules/_core/types/result"

import { attempt, attemptAsync, attemptExpected, type toError } from "~/src/lib/errors/result"

import { ROUTES } from "~/src/routes"

const FAILED = "failed"

const REFUSAL = { FULL: "full", MISSING: "missing" } as const

type Refusal = (typeof REFUSAL)[keyof typeof REFUSAL]

const NOT_AN_ERROR = "a plain text"

const refused = (reason: Refusal): Error => new Error(`The service answered: ${reason}`)

const throws = (thrown: Parameters<typeof toError>[0]) =>
  vi.fn<() => never>().mockImplementation(() => {
    throw thrown
  })

const expectation = (reason: Refusal) => ({ matches: ({ message }: Error): boolean => message.endsWith(reason), reason })

const reserve = (run: () => Promise<number>) =>
  attemptExpected({ expected: [expectation(REFUSAL.FULL), expectation(REFUSAL.MISSING)], run })

const labelOfReservation = async (run: () => Promise<number>) => {
  const reservation = await reserve(run)
  if (reservation.ok) {
    return attempt(() => new Intl.NumberFormat(I18N.SUPPORTED_LOCALE.EN_US, { maximumFractionDigits: reservation.value }).format(1))
  }

  return reservation
}

describe(attempt, () => {
  it("returns the value of code that works, an absent one included", () => {
    expect(attempt(() => [1])).toStrictEqual({ ok: true, value: [1] })
    expect(attempt(() => new Map<string, string>().get(FAILED))).toStrictEqual({ ok: true, value: undefined })
  })

  it("returns the error that the code threw", () => {
    const error = refused(REFUSAL.FULL)

    expect(attempt(throws(error))).toStrictEqual({ error, ok: false, reason: FAILED })
  })

  it("makes an error of anything else that was thrown, with its text and with it as the cause", () => {
    expect(attempt(throws(NOT_AN_ERROR))).toMatchObject({
      error: { cause: NOT_AN_ERROR, message: NOT_AN_ERROR },
      ok: false,
      reason: FAILED,
    })
  })
})

describe(attemptAsync, () => {
  it("returns the value of a promise that resolves", async () => {
    await expect(attemptAsync(() => Promise.resolve(1))).resolves.toStrictEqual({ ok: true, value: 1 })
  })

  it("returns the error of a promise that rejects, and of a function that throws before its promise exists", async () => {
    const error = refused(REFUSAL.FULL)
    const failure = { error, ok: false, reason: FAILED }

    await expect(attemptAsync(() => Promise.reject(error))).resolves.toStrictEqual(failure)
    await expect(attemptAsync(throws(error))).resolves.toStrictEqual(failure)
  })

  it.each([
    { is: isRedirect, kind: "redirect", thrown: () => redirect({ to: ROUTES.HOME }) },
    { is: isNotFound, kind: "not found", thrown: () => notFound() },
  ])("lets the router's $kind pass, which is not a failure", async ({ is, thrown }) => {
    const run = throws(thrown())

    await expect(attemptAsync(run)).rejects.toSatisfy(is)
  })
})

describe(attemptExpected, () => {
  it("returns the value of a request that works", async () => {
    await expect(reserve(() => Promise.resolve(1))).resolves.toStrictEqual({ ok: true, value: 1 })
  })

  it.each(Object.values(REFUSAL))("names the expected failure %s and keeps its error", async (reason) => {
    const error = refused(reason)

    await expect(reserve(() => Promise.reject(error))).resolves.toStrictEqual({ error, ok: false, reason })
  })

  it("throws an error that nobody expected, unchanged", async () => {
    const error = new Error("The service is down")

    await expect(reserve(() => Promise.reject(error))).rejects.toBe(error)
  })

  it("hides the value until the caller checks the result, and does not compile while an expected failure has no answer", async () => {
    const reservation = await reserve(() => Promise.resolve(1))

    expectTypeOf(reservation).toEqualTypeOf<Result<number, Refusal>>()
    expectTypeOf(reservation).not.toHaveProperty("value")
    expectTypeOf<Record<typeof REFUSAL.FULL, string>>().not.toExtend<Record<Refusal, string>>()

    expect(reservation.ok).toBe(true)
  })

  it("adds the failures that a function passes on to those of its own", async () => {
    expectTypeOf(labelOfReservation).returns.resolves.toEqualTypeOf<Result<string> | Result<string, Refusal>>()

    await expect(labelOfReservation(() => Promise.resolve(1))).resolves.toStrictEqual({ ok: true, value: "1" })
    await expect(labelOfReservation(() => Promise.resolve(-1))).resolves.toMatchObject({ ok: false, reason: FAILED })
    await expect(labelOfReservation(() => Promise.reject(refused(REFUSAL.FULL)))).resolves.toMatchObject({ reason: REFUSAL.FULL })
  })
})
