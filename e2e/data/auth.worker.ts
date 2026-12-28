import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import type { User } from "~/src/modules/user/user.types"

import { GITHUB_AUTHORIZE_TEST_PATH, githubTestIdentity } from "~/e2e/data/github"
import {
  GOOGLE_AUTHORIZE_TEST_PATH,
  GOOGLE_CALLBACK_PATH,
  GOOGLE_IDENTITY_PARAM,
  GOOGLE_PKCE_METHOD,
  GOOGLE_SCOPES,
  googleTestCode,
  googleTestIdentity,
} from "~/e2e/data/google"
import { encryptedTestTwoFactor } from "~/e2e/data/two-factor"
import { TEST_WORKER_KIND } from "~/e2e/data/worker"
import type { E2e } from "~/e2e/e2e.types"
import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { ROUTES } from "~/src/routes"

const GITHUB_CALLBACK_PATH = `${ROUTES.API.AUTH.BASE}/callback/${AUTH.PROVIDER.GITHUB}`

const AUTHORIZATION_CODE_RESPONSE = "code"

const SCOPE_SEPARATOR = " "

const refuseAuthorization = (error: string): Response => Response.json({ error }, { status: HTTP.STATUS.BAD_REQUEST })

const appCallback = ({ path, url: { origin, searchParams } }: { readonly path: string; readonly url: URL }): URL | undefined =>
  e2eZodSchemas.callbackAddress({ origin, path }).safeParse(searchParams.get("redirect_uri")).data

const testEmail = (url: URL): string | undefined => e2eZodSchemas.testEmail.safeParse(url.searchParams.get("email")).data

const turnOnTwoFactor = async ({
  email,
  env: { AUTH_SECRET, DB },
}: {
  readonly email: User["select"]["email"]
  readonly env: Cloudflare.Env
}): Promise<number> => {
  const { backupCodes, secret } = await encryptedTestTwoFactor(AUTH_SECRET)
  const [, enabled] = await DB.batch([
    DB.prepare(
      'INSERT INTO two_factor (id, secret, backup_codes, user_id, verified) SELECT ?, ?, ?, id, 1 FROM "user" WHERE email = ? ON CONFLICT(user_id) DO UPDATE SET secret = excluded.secret, backup_codes = excluded.backup_codes, verified = 1, failed_verification_count = 0, locked_until = NULL',
    ).bind(crypto.randomUUID(), secret, backupCodes, email),
    DB.prepare('UPDATE "user" SET two_factor_enabled = 1 WHERE email = ?').bind(email),
  ])

  return enabled?.meta.changes ?? 0
}

const requireTestEmail = (): Response => Response.json({ error: "A test email address is required" }, { status: HTTP.STATUS.BAD_REQUEST })

export const AUTH_TEST_WORKER = [
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/two-factor/turn-on",

    respond: async ({ env, url }) => {
      const email = testEmail(url)
      if (email) {
        return Response.json({ enabled: await turnOnTwoFactor({ email, env }) })
      }

      return requireTestEmail()
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: GITHUB_AUTHORIZE_TEST_PATH,

    respond: ({ env, url }) => {
      const redirectUri = appCallback({ path: GITHUB_CALLBACK_PATH, url })
      const state = url.searchParams.get("state")
      const code = url.searchParams.get("code") ?? ""
      if (url.searchParams.get("client_id") !== env.AUTH_GITHUB_CLIENT_ID) {
        return Promise.resolve(refuseAuthorization("The client_id is not the app's GitHub client"))
      }

      if (!redirectUri) {
        return Promise.resolve(refuseAuthorization("The redirect_uri is not the app's GitHub callback"))
      }

      if (state && githubTestIdentity(code)) {
        redirectUri.searchParams.set("code", code)
        redirectUri.searchParams.set("state", state)

        return Promise.resolve(Response.redirect(redirectUri.toString(), HTTP.STATUS.FOUND))
      }

      return Promise.resolve(refuseAuthorization("A state and a test identity code are required"))
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: GOOGLE_AUTHORIZE_TEST_PATH,

    respond: ({ env, url }) => {
      const { searchParams } = url
      const redirectUri = appCallback({ path: GOOGLE_CALLBACK_PATH, url })
      const scopes = new Set((searchParams.get("scope") ?? "").split(SCOPE_SEPARATOR))
      const state = searchParams.get("state")
      const codeChallenge = searchParams.get("code_challenge")
      const identity = googleTestIdentity(searchParams.get(GOOGLE_IDENTITY_PARAM) ?? "")
      if (searchParams.get("client_id") !== env.AUTH_GOOGLE_CLIENT_ID) {
        return Promise.resolve(refuseAuthorization("The client_id is not the app's Google client"))
      }

      if (!redirectUri) {
        return Promise.resolve(refuseAuthorization("The redirect_uri is not the app's Google callback"))
      }

      if (
        searchParams.get("response_type") !== AUTHORIZATION_CODE_RESPONSE ||
        searchParams.get("code_challenge_method") !== GOOGLE_PKCE_METHOD ||
        !GOOGLE_SCOPES.every((scope) => scopes.has(scope))
      ) {
        return Promise.resolve(
          refuseAuthorization("Google answers only an authorization code request with PKCE for the openid, email and profile scopes"),
        )
      }

      if (state && codeChallenge && identity) {
        redirectUri.searchParams.set("code", googleTestCode({ ...identity, codeChallenge }))
        redirectUri.searchParams.set("state", state)

        return Promise.resolve(Response.redirect(redirectUri.toString(), HTTP.STATUS.FOUND))
      }

      return Promise.resolve(refuseAuthorization("A state, a code challenge and a test identity are required"))
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/invitations/expire",

    respond: async ({ env, url }) => {
      const email = testEmail(url)
      if (email) {
        const { meta } = await env.DB.prepare(
          "UPDATE invitation SET expires_at = ? WHERE email = ? AND accepted_at IS NULL AND revoked_at IS NULL",
        )
          .bind(Date.now() - 1, email)
          .run()

        return Response.json({ expired: meta.changes })
      }

      return requireTestEmail()
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/password-resets/expire",

    respond: async ({ env, url }) => {
      const email = testEmail(url)
      if (email) {
        const { meta } = await env.DB.prepare(
          'UPDATE verification SET expires_at = ? WHERE value = (SELECT id FROM "user" WHERE email = ?)',
        )
          .bind(Date.now() - 1, email)
          .run()

        return Response.json({ expired: meta.changes })
      }

      return requireTestEmail()
    },
  },
] as const satisfies readonly E2e["workerEntry"][]
