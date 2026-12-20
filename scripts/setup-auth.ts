import { serve } from "bun"
import { existsSync } from "node:fs"
import { readFile, writeFile } from "node:fs/promises"
import process from "node:process"
import * as zod from "zod"

import { OWNER_ONLY, setVariable } from "~/src/platform/environment-file"
import { scriptArguments } from "~/src/platform/executables"
import { SITE_ORIGINS } from "~/src/platform/hosts"
import { LOCAL_SERVER } from "~/src/platform/local-server"

import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"
import { gitHubAppForm, readGitHubAppCredentials } from "~/src/integrations/github/github.manifest"
import { readGoogleClient } from "~/src/integrations/google/google.client"
import { GOOGLE_CLIENTS_URL } from "~/src/integrations/google/google.constants"

import { CONTENT_TYPE, ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { OAUTH_CLIENTS, type OAuthCredentials } from "~/src/data/auth"

import { oauthCallbackPath } from "~/src/lib/auth"

import { APP_NAME } from "~/src/presentation/branding"

const USAGE = "Usage: bun run auth:setup:<local|preview|production> <github [organization] | google [client file]>"

const NEXT_STEP = {
  [ENVIRONMENT.DEVELOPMENT]: "Restart bun run dev to use them.",
  [ENVIRONMENT.PREVIEW]: "bun run deploy:preview uploads them to the Worker.",
  [ENVIRONMENT.PRODUCTION]: "bun run deploy:production uploads them to the Worker.",
} as const

const environmentSchema = zod.enum([ENVIRONMENT.DEVELOPMENT, ENVIRONMENT.PREVIEW, ENVIRONMENT.PRODUCTION])
const providerSchema = zod.enum([AUTH_PROVIDER.GITHUB, AUTH_PROVIDER.GOOGLE])

const [environmentArgument, providerArgument, detail = ""] = scriptArguments()
const environmentAnswer = environmentSchema.safeParse(environmentArgument)

const providerAnswer = providerSchema.safeParse(providerArgument)
if (!environmentAnswer.success || !providerAnswer.success) {
  throw new Error(USAGE)
}

const environment = environmentAnswer.data
const provider = providerAnswer.data
const siteUrl = SITE_ORIGINS[environment]
const callbackUrl = `${siteUrl}${oauthCallbackPath(provider)}`

const saveCredentials = async ({ clientId, clientSecret }: OAuthCredentials): Promise<void> => {
  const { clientIdVariable, clientSecretVariable } = OAUTH_CLIENTS[provider]
  const file = `.env.${environment}`
  const template = await readFile(existsSync(file) ? file : ".env.example", "utf8")
  const withClientId = setVariable({ contents: template, name: clientIdVariable, value: clientId })

  await writeFile(file, setVariable({ contents: withClientId, name: clientSecretVariable, value: clientSecret }), { mode: OWNER_ONLY })
  process.stdout.write(`Saved ${clientIdVariable} and ${clientSecretVariable} to ${file}. ${NEXT_STEP[environment]}\n`)
}

const registerGitHubApp = async (): Promise<OAuthCredentials> => {
  const state = crypto.randomUUID()
  const registrationSchema = zod.object({ code: zod.string().nonempty(), state: zod.literal(state) })
  const { promise: code, resolve } = Promise.withResolvers<string>()

  const server = serve({
    fetch: (request): Response => {
      const { origin, searchParams } = new URL(request.url)
      const registration = registrationSchema.safeParse(Object.fromEntries(searchParams))

      if (registration.success) {
        resolve(registration.data.code)

        return new Response("You can close this page and return to the terminal.")
      }

      const name = environment === ENVIRONMENT.PRODUCTION ? APP_NAME : `${APP_NAME} ${environment}`
      const form = gitHubAppForm({ callbackUrl, name, organization: detail, returnUrl: origin, siteUrl, state })

      return new Response(form, { headers: { "content-type": `${CONTENT_TYPE.HTML}; charset=utf-8` } })
    },

    hostname: LOCAL_SERVER.HOST,
    port: 0,
  })

  process.stdout.write(`Open ${server.url.href} and register the app on GitHub.\n`)
  const registeredCode = await code
  await server.stop()

  return readGitHubAppCredentials(registeredCode)
}

if (provider === AUTH_PROVIDER.GITHUB) {
  await saveCredentials(await registerGitHubApp())
} else if (detail === "") {
  process.stdout.write(`Create a client of the type Web application on ${GOOGLE_CLIENTS_URL}
with the authorized redirect URI ${callbackUrl}
and download its JSON file. Then run this command again with the path of that file after google.\n`)
} else {
  await saveCredentials(readGoogleClient({ callbackUrl, contents: await readFile(detail, "utf8") }))
}
