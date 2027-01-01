import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import {
  browserHeaders,
  browserRequest,
  emailLink,
  emailToken,
  findUser,
  postJson,
  sessionCookie,
  signUp,
  signUpAndVerify,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { TESTING } from "~/src/modules/_core/constants/testing"
import { TIME } from "~/src/modules/_core/constants/time"
import type { User } from "~/src/modules/user/user.types"

import { present } from "~/src/lib/testing/lib/present"
import { flushWaitUntil } from "~/src/lib/testing/mocks/cloudflare"
import { getSentEmails } from "~/src/lib/testing/mocks/resend"

import { ROUTES } from "~/src/routes"

const verificationRequest = ({
  callbackURL,
  email,
}: {
  readonly callbackURL: string
  readonly email: User["select"]["email"]
}): Request => {
  const query = new URLSearchParams({ callbackURL, token: emailToken({ path: ROUTES.AUTH.VERIFY_EMAIL, recipient: email }) })

  return browserRequest({ pathname: `${ROUTES.API.AUTH.VERIFY_EMAIL}?${query}` })
}

describe("auth email verification", () => {
  it("emails a link to this site's verification page with a token on sign-up", async () => {
    const { email } = await signUp()

    expect(getSentEmails(email)).toHaveLength(1)
    expect(emailLink({ path: ROUTES.AUTH.VERIFY_EMAIL, recipient: email }).pathname).toBe(ROUTES.AUTH.VERIFY_EMAIL)
    expect(emailToken({ path: ROUTES.AUTH.VERIFY_EMAIL, recipient: email })).not.toBe("")
  })

  it("verifies the address and signs the user in", async () => {
    const { account, headers } = await signUpAndVerify()

    const session = await auth.api.getSession({ headers })

    expect(session?.user).toMatchObject({ email: account.email, emailVerified: true })
    await expect(findUser(account.email)).resolves.toMatchObject({ emailVerified: true })
  })

  it("sets a usable session cookie before redirecting the verification link to its localized callback", async () => {
    const { email } = await signUp()
    const callbackURL = `${TESTING.APP_URL}/pl-PL${ROUTES.AUTH.VERIFY_EMAIL}?verified=true`

    const response = await auth.handler(verificationRequest({ callbackURL, email }))

    expect(response.status).toBe(HTTP.STATUS.FOUND)
    expect(response.headers.get("location")).toBe(callbackURL)
    expect(response.headers.getSetCookie().join("; ")).toContain("HttpOnly")

    const session = await auth.api.getSession({ headers: browserHeaders({ cookie: sessionCookie({ response: response.headers }) }) })

    expect(session?.user).toMatchObject({ email, emailVerified: true })
  })

  it("does not create another session when a signed-out user reopens an already-used verification link", async () => {
    const { email } = await signUp()
    const callbackURL = `${TESTING.APP_URL}${ROUTES.AUTH.VERIFY_EMAIL}?verified=true`
    await auth.handler(verificationRequest({ callbackURL, email }))

    const response = await auth.handler(verificationRequest({ callbackURL, email }))

    expect(response.status).toBe(HTTP.STATUS.FOUND)
    expect(response.headers.get("location")).toBe(callbackURL)
    expect(response.headers.getSetCookie()).toStrictEqual([])
  })

  it("redirects an invalid token to the localized error page without setting a session cookie", async () => {
    const callbackURL = `${TESTING.APP_URL}/pl-PL${ROUTES.AUTH.VERIFY_EMAIL}?verified=true`
    const query = new URLSearchParams({ callbackURL, token: "invalid-token" })

    const response = await auth.handler(browserRequest({ pathname: `${ROUTES.API.AUTH.VERIFY_EMAIL}?${query}` }))

    expect(response.status).toBe(HTTP.STATUS.FOUND)
    expect(response.headers.get("location")).toBe(`${callbackURL}&error=INVALID_TOKEN`)
    expect(response.headers.getSetCookie()).toStrictEqual([])
  })

  it("rejects an invalid verification token", async () => {
    await expect(auth.api.verifyEmail({ headers: browserHeaders(), query: { token: "invalid-token" } })).rejects.toThrow(
      ERROR_CODES.INVALID_TOKEN.message,
    )
  })
})

const signInFrom = async ({
  account,
  referer,
}: {
  readonly account: { email: User["select"]["email"]; password: string }
  readonly referer: string | undefined
}) => {
  const request = postJson({ body: account, pathname: `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_IN_EMAIL}` })
  if (referer) {
    request.headers.set("referer", referer)
  }

  vi.mocked(getRequest).mockReturnValue(request)
  const response = await auth.handler(request)
  await flushWaitUntil()

  return response
}

describe("signing in before verifying", () => {
  it.each([
    {
      link: `${TESTING.APP_URL}/pl-PL${ROUTES.AUTH.VERIFY_EMAIL}?redirect=%2Fpl-PL%2Fapp%3Ftier%3Dcomplete&amp;token=`,
      referer: `${TESTING.APP_URL}/pl-PL${ROUTES.AUTH.SIGN_IN}?redirect=%2Fpl-PL%2Fapp%3Ftier%3Dcomplete`,
      subject: "Potwierdź adres e-mail",
    },
    {
      link: `${TESTING.APP_URL}${ROUTES.AUTH.VERIFY_EMAIL}?token=`,
      referer: `${TESTING.APP_URL}${ROUTES.AUTH.SIGN_IN}`,
      subject: "Verify your email address",
    },
    {
      link: `${TESTING.APP_URL}${ROUTES.AUTH.VERIFY_EMAIL}?token=`,
      referer: `https://example.org/pl-PL${ROUTES.AUTH.SIGN_IN}?redirect=%2Fpl-PL%2Fapp`,
      subject: "Verify your email address",
    },
    { link: `${TESTING.APP_URL}${ROUTES.AUTH.VERIFY_EMAIL}?token=`, referer: undefined, subject: "Verify your email address" },
  ])(
    "refuses the session and sends a fresh link in the language and with the return path of the sign-in page $referer",
    async ({ link, referer, subject }) => {
      const account = await signUp()
      vi.setSystemTime(Date.now() + TIME.MILLISECONDS_PER_MINUTE)

      const response = await signInFrom({ account, referer })

      expect(response.status).toBe(HTTP.STATUS.FORBIDDEN)
      expect(response.headers.getSetCookie()).toStrictEqual([])

      const deliveries = getSentEmails(account.email)

      expect(deliveries).toHaveLength(2)
      expect(deliveries[1]?.subject).toBe(subject)
      expect(deliveries[1]?.html).toContain(`href="${link}`)
    },
  )

  it("sends the fresh link even when the sign-in falls in the same second as the sign-up, whose token is the same", async () => {
    vi.setSystemTime(Date.now())
    const account = await signUp()

    const response = await signInFrom({ account, referer: undefined })

    expect(response.status).toBe(HTTP.STATUS.FORBIDDEN)

    const deliveries = getSentEmails(account.email)

    expect(deliveries).toHaveLength(2)

    const [signUpEmail, signInEmail] = deliveries
    const token = /token=(?<token>[\w.-]+)/u.exec(present(signUpEmail?.html))?.groups?.["token"]

    expect(signInEmail?.html).toContain(`token=${token}`)
    expect(signInEmail?.idempotencyKey).not.toBe(signUpEmail?.idempotencyKey)
  })

  it("sends nothing when the password is wrong, so a stranger cannot trigger the email", async () => {
    const account = await signUp()

    const response = await signInFrom({ account: { ...account, password: "Wrong-Password1!" }, referer: undefined })

    expect(response.status).toBe(HTTP.STATUS.UNAUTHORIZED)
    expect(getSentEmails(account.email)).toHaveLength(1)
  })
})
