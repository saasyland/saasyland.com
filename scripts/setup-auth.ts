import { serve } from "bun"
import { existsSync } from "node:fs"
import { readFile, writeFile } from "node:fs/promises"
import process from "node:process"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { oauthCallbackPath } from "~/src/integrations/better-auth/auth.oauth"
import { gitHubAppForm, readGitHubAppCredentials } from "~/src/integrations/better-auth/auth.oauth.github"
import { readGoogleClient } from "~/src/integrations/better-auth/auth.oauth.google"
import type { Auth } from "~/src/integrations/better-auth/auth.types"

import { DEPLOY_SECRETS } from "~/src/modules/_core/constants/deploy-secrets"
import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { HTTP } from "~/src/modules/_core/constants/http"
import { LOCAL_SERVER } from "~/src/modules/_core/constants/local-server"

import { setVariable } from "~/src/lib/deploy/environment-file"
import { scriptArguments } from "~/src/lib/programs/executables"

import { scriptsZodSchemas } from "~/scripts/scripts.zod"
import { APP_NAME } from "~/src/presentation/branding"

const USAGE = "Usage: bun run auth:setup:<local|preview|production> <github [organization] | google [client file]>"

const NEXT_STEP = {
  [ENVIRONMENT.NAME.DEVELOPMENT]: "Restart bun run dev to use them.",
  [ENVIRONMENT.NAME.PREVIEW]: "bun run deploy:preview uploads them to the Worker.",
  [ENVIRONMENT.NAME.PRODUCTION]: "bun run deploy:production uploads them to the Worker.",
} as const

const [environmentArgument, providerArgument, detail] = scriptArguments()
const environmentAnswer = scriptsZodSchemas.authEnvironment.safeParse(environmentArgument)

const providerAnswer = scriptsZodSchemas.authProvider.safeParse(providerArgument)
if (!environmentAnswer.success || !providerAnswer.success) {
  throw new Error(USAGE)
}

const environment = environmentAnswer.data
const provider = providerAnswer.data
const siteUrl = ENVIRONMENT.SITE_ORIGINS[environment]
const callbackUrl = `${siteUrl}${oauthCallbackPath(provider)}`

const saveCredentials = async ({ clientId, clientSecret }: Auth["oauthCredentials"]): Promise<void> => {
  const { clientIdVariable, clientSecretVariable } = AUTH.OAUTH.CLIENTS[provider]
  const file = `.env.${environment}`
  const template = await readFile(existsSync(file) ? file : ".env.example", "utf8")
  const withClientId = setVariable({ contents: template, name: clientIdVariable, value: clientId })

  await writeFile(file, setVariable({ contents: withClientId, name: clientSecretVariable, value: clientSecret }), {
    mode: DEPLOY_SECRETS.FILE_MODE,
  })
  process.stdout.write(`Saved ${clientIdVariable} and ${clientSecretVariable} to ${file}. ${NEXT_STEP[environment]}\n`)
}

const registerGitHubApp = async (): Promise<Auth["oauthCredentials"]> => {
  const state = crypto.randomUUID()
  const code = Promise.withResolvers<string>()

  const server = serve({
    fetch: (request): Response => {
      const { origin, searchParams } = new URL(request.url)
      const registration = scriptsZodSchemas.gitHubRegistration(state).safeParse(Object.fromEntries(searchParams))

      if (registration.success) {
        code.resolve(registration.data.code)

        return new Response("You can close this page and return to the terminal.")
      }

      const name = environment === ENVIRONMENT.NAME.PRODUCTION ? APP_NAME : `${APP_NAME} ${environment}`
      const form = gitHubAppForm({ callbackUrl, name, organization: detail, returnUrl: origin, siteUrl, state })

      return new Response(form, { headers: { "content-type": `${HTTP.CONTENT_TYPE.HTML}; charset=utf-8` } })
    },

    hostname: LOCAL_SERVER.ADDRESS.HOST,
    port: 0,
  })

  process.stdout.write(`Open ${server.url.href} and register the app on GitHub.\n`)
  const registeredCode = await code.promise
  await server.stop()

  return readGitHubAppCredentials(registeredCode)
}

if (provider === AUTH.PROVIDER.GITHUB) {
  await saveCredentials(await registerGitHubApp())
} else if (detail) {
  await saveCredentials(readGoogleClient({ callbackUrl, contents: await readFile(detail, "utf8") }))
} else {
  process.stdout.write(`Create a client of the type Web application on ${AUTH.GOOGLE_CLIENTS_URL}
with the authorized redirect URI ${callbackUrl}
and download its JSON file. Then run this command again with the path of that file after google.\n`)
}
