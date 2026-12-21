import * as zod from "zod"

import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"
import { GOOGLE_CLIENTS_URL } from "~/src/integrations/google/google.constants"

import { OAUTH_CLIENTS, type OAuthCredentials } from "~/src/data/auth"

const clientIdSchema = zod.string().regex(OAUTH_CLIENTS[AUTH_PROVIDER.GOOGLE].clientIdFormat)

const redirectUrisSchema = zod.array(zod.string()).default([])

const clientFileSchema = zod.object({
  web: zod.object({ client_id: clientIdSchema, client_secret: zod.string(), redirect_uris: redirectUrisSchema }),
})

export const readGoogleClient = ({
  callbackUrl,
  contents,
}: {
  readonly callbackUrl: string
  readonly contents: string
}): OAuthCredentials => {
  const client = clientFileSchema.safeParse(JSON.parse(contents))

  if (!client.success) {
    throw new Error("This is not the JSON file of a Google OAuth client of the type Web application.")
  }

  const { client_id: clientId, client_secret: clientSecret, redirect_uris: redirectUris } = client.data.web

  if (!redirectUris.includes(callbackUrl)) {
    throw new Error(
      `Add ${callbackUrl} to the authorized redirect URIs of the client on ${GOOGLE_CLIENTS_URL}, download its JSON file again and rerun this command.`,
    )
  }

  return { clientId, clientSecret }
}
