import type { APIRequestContext } from "@playwright/test"

import { LICENSE_EMAIL_PURPOSE } from "~/src/modules/license/license.constants"
import { WITHDRAWAL_EMAIL_PURPOSE } from "~/src/modules/withdrawal/withdrawal.constants"

import { getSentEmails, latestEmail } from "~/e2e/fixtures/emails"
import { expect } from "~/e2e/fixtures/test"

export const isPurchaseConfirmation = ({ idempotencyKey }: { readonly idempotencyKey: string }): boolean =>
  idempotencyKey.startsWith(`${LICENSE_EMAIL_PURPOSE.PURCHASE_CONFIRMATION}/`)

export const expectPurchaseConfirmation = async ({
  recipient,
  request,
}: {
  readonly recipient: string
  readonly request: APIRequestContext
}): Promise<string> => {
  await expect
    .poll(async () => {
      const emails = await getSentEmails({ recipient, request })

      return emails.filter((sent) => isPurchaseConfirmation(sent)).length
    })
    .toBe(1)

  const emails = await getSentEmails({ recipient, request })

  const email = emails.find((sent) => isPurchaseConfirmation(sent))
  if (!email) {
    throw new Error(`No purchase confirmation was sent to ${recipient}`)
  }

  expect(email.to).toEqual([recipient])

  return `${email.subject}\n${email.html}`
}

export const expectWithdrawalAcknowledgement = async ({
  recipient,
  request,
}: {
  readonly recipient: string
  readonly request: APIRequestContext
}): Promise<string> => {
  const email = await latestEmail({ expectedCount: 1, purpose: WITHDRAWAL_EMAIL_PURPOSE.WITHDRAWAL_ACKNOWLEDGEMENT, recipient, request })

  expect(email.subject).toBe("We received your withdrawal")

  return email.html
}

export const expectWithdrawalNotification = async ({
  recipient,
  reference,
  request,
}: {
  readonly recipient: string
  readonly reference: string
  readonly request: APIRequestContext
}): Promise<string> => {
  const isNotification = ({ html, idempotencyKey }: { readonly html: string; readonly idempotencyKey: string }): boolean =>
    idempotencyKey.startsWith(`${WITHDRAWAL_EMAIL_PURPOSE.WITHDRAWAL_NOTIFICATION}/`) && html.includes(reference)

  await expect
    .poll(async () => {
      const emails = await getSentEmails({ recipient, request })

      return emails.filter((sent) => isNotification(sent)).length
    })
    .toBe(1)

  const emails = await getSentEmails({ recipient, request })

  const email = emails.find((sent) => isNotification(sent))
  if (!email) {
    throw new Error(`No withdrawal notification for ${reference} was sent to ${recipient}`)
  }

  return email.html
}
