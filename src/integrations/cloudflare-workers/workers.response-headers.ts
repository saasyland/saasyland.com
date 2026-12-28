import { WORKERS } from "~/src/integrations/cloudflare-workers/workers.constants"
import { deLocalizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { HTTP } from "~/src/modules/_core/constants/http"
import { SECURITY } from "~/src/modules/_core/constants/security"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"

import { isUnderPath } from "~/src/lib/navigation/under-path"
import { fontPreloads } from "~/src/lib/seo/font-preloads"

const isSelfFramed = (pathname: string): boolean => {
  const path = deLocalizePathname(pathname)

  return WORKERS.SELF_FRAMED_ROUTES.some((parent) => isUnderPath({ parent, path }))
}

const framingHeaders = ({ pathname, policy }: { readonly pathname: string; readonly policy: string }): Readonly<Record<string, string>> => {
  if (isSelfFramed(pathname)) {
    return {
      [SECURITY.HEADER.CONTENT_SECURITY_POLICY]: policy.replace(
        SECURITY.CONTENT_SECURITY_POLICY.FRAME_ANCESTORS,
        SECURITY.SELF_FRAMING.FRAME_ANCESTORS,
      ),
      [SECURITY.HEADER.FRAME_OPTIONS]: SECURITY.SELF_FRAMING.FRAME_OPTIONS,
    }
  }

  return { [SECURITY.HEADER.CONTENT_SECURITY_POLICY]: policy }
}

export const withSecurityHeaders = ({ request, response }: { readonly request: Request; readonly response: Response }): Response => {
  const { pathname, protocol } = new URL(request.url)
  const policy = response.headers.get(SECURITY.HEADER.CONTENT_SECURITY_POLICY) ?? SECURITY.HEADERS[SECURITY.HEADER.CONTENT_SECURITY_POLICY]
  const secured = new Response(response.body, response)
  const transport = protocol === "https:" ? SECURITY.HTTPS_HEADERS : {}

  for (const [name, value] of Object.entries({ ...SECURITY.HEADERS, ...transport, ...framingHeaders({ pathname, policy }) })) {
    secured.headers.set(name, value)
  }

  return secured
}

export const setDocumentHeaders = ({ headers, locale }: { readonly headers: Headers; readonly locale: I18n["locale"] }): void => {
  const fonts = fontPreloads(locale).map(
    (font) => `<${font.href}>; rel=preload; as=font; type="${font.type}"; crossorigin=${font.crossOrigin}`,
  )

  headers.set("Content-Type", withUtf8Charset(HTTP.CONTENT_TYPE.HTML))
  headers.append("Link", fonts.join(", "))
  headers.set(HTTP.HEADER.CACHE_CONTROL, HTTP.CACHE_CONTROL.REVALIDATE)
  headers.append("Vary", "Cookie")
  for (const name of WORKERS.STALE_DOCUMENT_HEADERS) {
    headers.delete(name)
  }
}
