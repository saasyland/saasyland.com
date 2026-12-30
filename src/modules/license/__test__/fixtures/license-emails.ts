import { assert, expect } from "vite-plus/test"

import { getSentEmails } from "~/src/lib/testing/mocks/resend"

export const spaced = (text: string): string => text.replaceAll(/\s+/gu, " ")

export const onlyEmail = (recipient: string) => {
  const [email, ...others] = getSentEmails(recipient)

  expect(others).toStrictEqual([])

  assert(email, `No email was sent to ${recipient}`)

  return { ...email, subject: spaced(email.subject), text: spaced(email.html) }
}
