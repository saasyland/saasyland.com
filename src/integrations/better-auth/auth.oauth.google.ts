import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import type { Auth } from "~/src/integrations/better-auth/auth.types"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

const credentialsFor = ({
  callbackUrl,
  client,
}: {
  readonly callbackUrl: string
  readonly client: Auth["googleClient"]
}): Auth["oauthCredentials"] => {
  if (client.redirect_uris.includes(callbackUrl)) {
    return { clientId: client.client_id, clientSecret: client.client_secret }
  }

  throw new Error(
    `Add ${callbackUrl} to the authorized redirect URIs of the client on ${AUTH.GOOGLE_CLIENTS_URL}, download its JSON file again and rerun this command.`,
  )
}

export const readGoogleClient = ({
  callbackUrl,
  contents,
}: {
  readonly callbackUrl: string
  readonly contents: string
}): Auth["oauthCredentials"] => {
  const file = authZodSchemas.clientFile.safeParse(JSON.parse(contents))

  if (file.success) {
    return credentialsFor({ callbackUrl, client: file.data.web })
  }

  throw new Error("This is not the JSON file of a Google OAuth client of the type Web application.")
}
