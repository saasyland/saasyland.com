import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { oauthCallbackPath } from "~/src/integrations/better-auth/auth.oauth"

import type { LiveSite } from "~/src/modules/_core/types/live-site"
import { liveSiteZodSchemas } from "~/src/modules/_core/zod/live-site"

import { ROUTES } from "~/src/routes"

type OAuthProvider = (typeof AUTH.OAUTH.PROVIDERS)[number]

const AUTHORIZE_PARAM = {
  CLIENT_ID: "client_id",
  REDIRECT_URI: "redirect_uri",
} as const

const findSignInProblems =
  ({ id, name }: OAuthProvider) =>
  async ({ origin, response }: { readonly origin: string; readonly response: Response }): Promise<readonly string[]> => {
    const signIn = liveSiteZodSchemas.signInResponse.safeParse(await response.json())
    if (signIn.success) {
      const { authorizeOrigin, clientIdFormat } = AUTH.OAUTH.CLIENTS[id]
      const authorize = new URL(signIn.data.url)
      const redirectUri = `${origin}${oauthCallbackPath(id)}`

      return [
        { found: authorize.origin !== authorizeOrigin, problem: `the authorize URL is not on ${authorizeOrigin}` },
        {
          found: !clientIdFormat.test(authorize.searchParams.get(AUTHORIZE_PARAM.CLIENT_ID) ?? ""),
          problem: `${AUTHORIZE_PARAM.CLIENT_ID} is not a ${name} OAuth client ID`,
        },
        {
          found: authorize.searchParams.get(AUTHORIZE_PARAM.REDIRECT_URI) !== redirectUri,
          problem: `${AUTHORIZE_PARAM.REDIRECT_URI} is not ${redirectUri}`,
        },
      ]
        .filter(({ found }) => found)
        .map(({ problem }) => problem)
    }

    return ["the answer carries no authorize URL"]
  }

export const signInPost = (provider: OAuthProvider): LiveSite["post"] => ({
  body: { callbackURL: ROUTES.AUTH.CALLBACK, errorCallbackURL: ROUTES.AUTH.SIGN_IN, provider: provider.id },
  findProblems: findSignInProblems(provider),
  name: `${provider.name} sign-in`,
})

export const verifyAuth = ({
  file,
  values,
}: {
  readonly file: string
  readonly values: Readonly<Record<string, string | undefined>>
}): string => {
  const clients = AUTH.OAUTH.PROVIDERS.map(({ id, name }) => {
    const { clientIdFormat, clientIdVariable } = AUTH.OAUTH.CLIENTS[id]

    return { name, valid: clientIdFormat.test(values[clientIdVariable] ?? ""), variable: clientIdVariable }
  })
  const problems = clients
    .filter(({ valid }) => !valid)
    .map(({ name, variable }) => `${variable} in ${file} is not a ${name} OAuth client ID.`)
  const [problem] = problems

  if (problem) {
    throw new Error(problems.join("\n"))
  }

  return clients.map(({ name, variable }) => `${variable} in ${file} is a ${name} OAuth client ID.`).join("\n")
}
