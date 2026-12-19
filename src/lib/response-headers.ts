import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { deLocalizePathname } from "~/src/integrations/use-intl/i18n.paths"

import {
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

import { fontPreloads } from "~/src/presentation/document-assets"
import { ROUTES } from "~/src/routes"

interface SecurityContext {
  readonly policy: string
  readonly protocol: string
}

const STALE_DOCUMENT_HEADERS = ["Content-Length", "ETag", "Last-Modified"]

const SELF_FRAMED_ROUTES: readonly string[] = [ROUTES.PREVIEW.BASE]

export const withSecurityHeaders = ({
  response,
  securityContext: { policy, protocol },
}: {
  readonly response: Response
  readonly securityContext: SecurityContext
}): Response => {
  const secured = new Response(response.body, response)
  const headers = protocol === "https:" ? { ...SECURITY_HEADERS, ...HTTPS_SECURITY_HEADERS } : SECURITY_HEADERS

  for (const [name, value] of Object.entries({ ...headers, [SECURITY_HEADER.CONTENT_SECURITY_POLICY]: policy })) {
    secured.headers.set(name, value)
  }

  return secured
}

export const isSelfFramed = (pathname: string): boolean => {
  const route = deLocalizePathname(pathname)

  return SELF_FRAMED_ROUTES.some((prefix) => route === prefix || route.startsWith(`${prefix}/`))
}

export const withSelfFraming = ({
  response,
  securityContext: { policy, protocol },
}: {
  readonly response: Response
  readonly securityContext: SecurityContext
}): Response => {
  const framed = withSecurityHeaders({
    response,
    securityContext: {
      policy: policy.replace(CONTENT_SECURITY_POLICY.FRAME_ANCESTORS, SELF_FRAMING.FRAME_ANCESTORS),
      protocol,
    },
  })
  framed.headers.set(SECURITY_HEADER.FRAME_OPTIONS, SELF_FRAMING.FRAME_OPTIONS)

  return framed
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
