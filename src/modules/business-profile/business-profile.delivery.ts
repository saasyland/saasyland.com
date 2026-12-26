import "@tanstack/react-start/server-only"

import { serveStoredImage } from "~/src/integrations/cloudflare-r2/r2.delivery"

import { BUSINESS_LOGO_PATH_PREFIX } from "~/src/modules/_core/constants/static-files"
import { BUSINESS_LOGO_EDGE_CACHE_NAME } from "~/src/modules/business-profile/business-profile.constants"
import { BUSINESS_LOGO_FORMATS } from "~/src/modules/business-profile/business-profile.logo"

const LOGO_PATH = new URLPattern({ pathname: String.raw`${BUSINESS_LOGO_PATH_PREFIX}/:file([0-9a-f\-]{36}\.[a-z]{3,4})` })

export const serveBusinessLogo = ({ request }: { readonly request: Request }): Promise<Response> =>
  serveStoredImage({ cacheName: BUSINESS_LOGO_EDGE_CACHE_NAME, formats: BUSINESS_LOGO_FORMATS, pattern: LOGO_PATH, request })
