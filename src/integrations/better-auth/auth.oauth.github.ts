import type { Auth } from "~/src/integrations/better-auth/auth.types"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import { GITHUB } from "~/src/integrations/github/github.constants"

import { HTTP } from "~/src/modules/_core/constants/http"

import { escapeXml } from "~/src/lib/seo/sitemap"

export const gitHubAppForm = ({
  callbackUrl,
  name,
  organization,
  returnUrl,
  siteUrl,
  state,
}: {
  readonly callbackUrl: string
  readonly name: string
  readonly organization: string | undefined
  readonly returnUrl: string
  readonly siteUrl: string
  readonly state: string
}): string => {
  const account = organization ? `/organizations/${encodeURIComponent(organization)}` : ""

  const manifest = JSON.stringify({
    callback_urls: [callbackUrl],
    default_permissions: { emails: "read" },
    name,
    public: true,
    redirect_url: returnUrl,
    url: siteUrl,
  })

  return `<!doctype html>
<title>${escapeXml(name)}</title>
<form action="${GITHUB.ORIGIN}${account}/settings/apps/new?state=${state}" method="post">
  <input name="manifest" type="hidden" value="${escapeXml(manifest)}">
  <button>Register ${escapeXml(name)} on GitHub</button>
</form>`
}

export const readGitHubAppCredentials = async (code: string): Promise<Auth["oauthCredentials"]> => {
  const response = await fetch(`${GITHUB.API.ORIGIN}/app-manifests/${encodeURIComponent(code)}/conversions`, {
    headers: GITHUB.API.HEADERS,
    method: HTTP.METHOD.POST,
    signal: AbortSignal.timeout(GITHUB.REQUEST_TIMEOUT_MS),
  })

  if (response.ok) {
    return authZodSchemas.app.parse(await response.json())
  }

  throw new Error(`GitHub answered ${response.status} to the request for the keys of the new app. Run this command again.`)
}
