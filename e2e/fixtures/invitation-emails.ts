import type { APIRequestContext } from "@playwright/test"

import { INVITATION_EMAIL_PURPOSE } from "~/src/modules/invitation/invitation.constants"

import { latestEmail, linkTo } from "~/e2e/fixtures/emails"
import { expect } from "~/e2e/fixtures/test"
import { APP_NAME } from "~/src/presentation/branding"

export const expectInvitationEmail = async ({
  expectedCount = 1,
  recipient,
  request,
}: {
  readonly expectedCount?: number
  readonly recipient: string
  readonly request: APIRequestContext
}): Promise<URL> => {
  const email = await latestEmail({ expectedCount, purpose: INVITATION_EMAIL_PURPOSE.INVITATION, recipient, request })

  expect(email.subject).toBe(`You're invited to ${APP_NAME}`)
  expect(email.html).toContain('lang="en-US"')

  return linkTo({ html: email.html, path: "/auth/invite" })
}
