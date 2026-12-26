import { SELF_FRAMED_ROUTES, STALE_DOCUMENT_HEADERS } from "~/src/integrations/cloudflare-workers/workers.constants"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { deLocalizePathname } from "~/src/integrations/use-intl/i18n.paths"

import {
  BASE_CONTENT_SECURITY_POLICY,
  CACHE_CONTROL,
  CACHE_CONTROL_HEADER,
  CONTENT_SECURITY_POLICY,
  CONTENT_TYPE,
  HTTPS_SECURITY_HEADERS,
  SECURITY_HEADER,
  SECURITY_HEADERS,
  SELF_FRAMING,
} from "~/src/modules/_core/constants/api"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"

import { isUnderPath } from "~/src/lib/navigation/under-path"
import { fontPreloads } from "~/src/lib/seo/font-preloads"

const isSelfFramed = (pathname: string): boolean => {
  const path = deLocalizePathname(pathname)

  return SELF_FRAMED_ROUTES.some((parent) => isUnderPath({ parent, path }))
}

const framingHeaders = ({ pathname, policy }: { readonly pathname: string; readonly policy: string }): Readonly<Record<string, string>> => {
  if (isSelfFramed(pathname)) {
    return {
      [SECURITY_HEADER.CONTENT_SECURITY_POLICY]: policy.replace(CONTENT_SECURITY_POLICY.FRAME_ANCESTORS, SELF_FRAMING.FRAME_ANCESTORS),
      [SECURITY_HEADER.FRAME_OPTIONS]: SELF_FRAMING.FRAME_OPTIONS,
    }
  }

  return { [SECURITY_HEADER.CONTENT_SECURITY_POLICY]: policy }
}

export const withSecurityHeaders = ({ request, response }: { readonly request: Request; readonly response: Response }): Response => {
  const { pathname, protocol } = new URL(request.url)
  const policy = response.headers.get(SECURITY_HEADER.CONTENT_SECURITY_POLICY) ?? BASE_CONTENT_SECURITY_POLICY
  const secured = new Response(response.body, response)
  const transport = protocol === "https:" ? HTTPS_SECURITY_HEADERS : {}

  for (const [name, value] of Object.entries({ ...SECURITY_HEADERS, ...transport, ...framingHeaders({ pathname, policy }) })) {
    secured.headers.set(name, value)
  }

  return secured
}

export const setDocumentHeaders = ({ headers, locale }: { readonly headers: Headers; readonly locale: SupportedLocale }): void => {
  const fonts = fontPreloads(locale).map(
    (font) => `<${font.href}>; rel=preload; as=font; type="${font.type}"; crossorigin=${font.crossOrigin}`,
  )

  headers.set("Content-Type", withUtf8Charset(CONTENT_TYPE.HTML))
  headers.append("Link", fonts.join(", "))
  headers.set(CACHE_CONTROL_HEADER, CACHE_CONTROL.REVALIDATE)
  headers.append("Vary", "Cookie")
  for (const name of STALE_DOCUMENT_HEADERS) {
    headers.delete(name)
  }
}
