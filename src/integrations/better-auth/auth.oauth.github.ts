import * as zod from "zod"

import { GITHUB_API_HEADERS, GITHUB_API_ORIGIN, GITHUB_ORIGIN, GITHUB_REQUEST_TIMEOUT_MS } from "~/src/integrations/github/github.constants"

import { HTTP_METHOD } from "~/src/modules/_core/constants/api"

import type { OAuthCredentials } from "~/src/data/auth"

import { escapeXml } from "~/src/lib/sitemap"

const appSchema = zod.object({ client_id: zod.string(), client_secret: zod.string() })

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
  readonly organization: string
  readonly returnUrl: string
  readonly siteUrl: string
  readonly state: string
}): string => {
  const account = organization === "" ? "" : `/organizations/${encodeURIComponent(organization)}`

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
<form action="${GITHUB_ORIGIN}${account}/settings/apps/new?state=${state}" method="post">
  <input name="manifest" type="hidden" value="${escapeXml(manifest)}">
  <button>Register ${escapeXml(name)} on GitHub</button>
</form>`
}

export const readGitHubAppCredentials = async (code: string): Promise<OAuthCredentials> => {
  const response = await fetch(`${GITHUB_API_ORIGIN}/app-manifests/${encodeURIComponent(code)}/conversions`, {
    headers: GITHUB_API_HEADERS,
    method: HTTP_METHOD.POST,
    signal: AbortSignal.timeout(GITHUB_REQUEST_TIMEOUT_MS),
  })

  if (response.ok) {
    const { client_id: clientId, client_secret: clientSecret } = appSchema.parse(await response.json())

    return { clientId, clientSecret }
  }

  throw new Error(`GitHub answered ${String(response.status)} to the request for the keys of the new app. Run this command again.`)
}
