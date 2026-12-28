import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import type { Auth } from "~/src/integrations/better-auth/auth.types"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

export const readGoogleClient = ({
  callbackUrl,
  contents,
}: {
  readonly callbackUrl: string
  readonly contents: string
}): Auth["oauthCredentials"] => {
  const client = authZodSchemas.clientFile.safeParse(JSON.parse(contents))

  if (!client.success) {
    throw new Error("This is not the JSON file of a Google OAuth client of the type Web application.")
  }

  const { client_id: clientId, client_secret: clientSecret, redirect_uris: redirectUris } = client.data.web

  if (redirectUris.includes(callbackUrl)) {
    return { clientId, clientSecret }
  }

  throw new Error(
    `Add ${callbackUrl} to the authorized redirect URIs of the client on ${AUTH.GOOGLE_CLIENTS_URL}, download its JSON file again and rerun this command.`,
  )
}
