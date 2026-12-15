import { createElement } from "react"

import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test"

import { getSentEmails } from "~/src/platform/testing/mocks/resend"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { type RenderedEmail, renderEmail } from "~/src/integrations/resend/resend.utils"

import { LICENSE_EMAIL_PURPOSE, LICENSE_ORDER_EMAIL_LEASE_SECONDS } from "~/src/modules/license/license.constants"
import { licenseOrderEmail } from "~/src/modules/license/license.schema"
import { sendOrderEmail } from "~/src/modules/license/use-cases/send-order-email"

import { MILLISECONDS_PER_DAY, MILLISECONDS_PER_SECOND } from "~/src/lib/duration"
import { codeUnitOrder } from "~/src/lib/sort-order"

const NOW = new Date("2026-12-15T10:00:00.000Z")
const RECIPIENT = "buyer@example.test"
const ORDER_EMAIL = { polarOrderId: "ord_once", purpose: LICENSE_EMAIL_PURPOSE.PURCHASE_CONFIRMATION }

vi.mock(import("@tanstack/react-start/server-only"), () => ({}))

const message = (subject: string): Promise<RenderedEmail> =>
  renderEmail({ react: createElement("p", null, subject), subject, to: RECIPIENT })

const later = (milliseconds: number): Date => new Date(NOW.getTime() + milliseconds)

const sentSubjects = (): string[] => getSentEmails(RECIPIENT).map(({ subject }) => subject)

beforeEach(async () => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] })
  await db.delete(licenseOrderEmail)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it("sends the email once and records it, so no later delivery sends it again, even after Resend has forgotten the key", async () => {
  const compose = vi.fn(() => message("Your licence"))

  await sendOrderEmail(ORDER_EMAIL, compose)
  await sendOrderEmail(ORDER_EMAIL, compose)
  vi.setSystemTime(later(2 * MILLISECONDS_PER_DAY))
  await sendOrderEmail(ORDER_EMAIL, compose)

  expect(sentSubjects()).toStrictEqual(["Your licence"])
  expect(compose).toHaveBeenCalledOnce()
  expect(await db.select().from(licenseOrderEmail)).toStrictEqual([
    expect.objectContaining({ ...ORDER_EMAIL, leaseExpiresAt: null, message: null, sentAt: NOW }),
  ])
})

it("sends the message it built first when a failed delivery is repeated, whatever it would build now", async () => {
  vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new TypeError("fetch failed"))

  await expect(sendOrderEmail(ORDER_EMAIL, () => message("Built first"))).rejects.toThrow(`Failed to send "Built first" to ${RECIPIENT}`)
  const compose = vi.fn(() => message("Built later"))
  await sendOrderEmail(ORDER_EMAIL, compose)

  expect(sentSubjects()).toStrictEqual(["Built first"])
  expect(compose).not.toHaveBeenCalled()
})

it("lets a repeated delivery try again at once after a message that could not be built", async () => {
  await expect(sendOrderEmail(ORDER_EMAIL, () => Promise.reject(new Error("Polar is unavailable")))).rejects.toThrow("Polar is unavailable")

  await sendOrderEmail(ORDER_EMAIL, () => message("Your licence"))

  expect(sentSubjects()).toStrictEqual(["Your licence"])
})

it("fails a delivery while another one holds the claim, so Polar retries it, and claims the email once the lease has run out", async () => {
  await db
    .insert(licenseOrderEmail)
    .values({ ...ORDER_EMAIL, leaseExpiresAt: later(LICENSE_ORDER_EMAIL_LEASE_SECONDS * MILLISECONDS_PER_SECOND) })

  await expect(sendOrderEmail(ORDER_EMAIL, () => message("Your licence"))).rejects.toThrow(
    `another delivery is sending the ${ORDER_EMAIL.purpose} email of order ${ORDER_EMAIL.polarOrderId}`,
  )
  vi.setSystemTime(later(LICENSE_ORDER_EMAIL_LEASE_SECONDS * MILLISECONDS_PER_SECOND))
  await sendOrderEmail(ORDER_EMAIL, () => message("Your licence"))

  expect(sentSubjects()).toStrictEqual(["Your licence"])
})

it("sends one email when two deliveries of the same order arrive together", async () => {
  const results = await Promise.allSettled([
    sendOrderEmail(ORDER_EMAIL, () => message("Your licence")),
    sendOrderEmail(ORDER_EMAIL, () => message("Your licence")),
  ])

  expect(results.map(({ status }) => status).toSorted(codeUnitOrder)).toStrictEqual(["fulfilled", "rejected"])
  expect(sentSubjects()).toStrictEqual(["Your licence"])
})

it("keeps a record for each purpose of an order", async () => {
  await sendOrderEmail(ORDER_EMAIL, () => message("Your licence"))
  await sendOrderEmail({ ...ORDER_EMAIL, purpose: LICENSE_EMAIL_PURPOSE.REFUND_NOTICE }, () => message("Your refund"))

  expect(sentSubjects()).toStrictEqual(["Your licence", "Your refund"])
})
