import "@tanstack/react-start/server-only"

import { serveStoredImage } from "~/src/integrations/cloudflare-r2/r2.delivery"

import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import { BUSINESS_PROFILE } from "~/src/modules/business-profile/business-profile.constants"
import { BUSINESS_LOGO_FORMATS } from "~/src/modules/business-profile/business-profile.utils"

const LOGO_PATH = new URLPattern({ pathname: String.raw`${STATIC_FILES.PATH_PREFIX.BUSINESS_LOGO}/:file([0-9a-f\-]{36}\.[a-z]{3,4})` })

export const serveBusinessLogo = ({ request }: { readonly request: Request }): Promise<Response> =>
  serveStoredImage({ cacheName: BUSINESS_PROFILE.LOGO.EDGE_CACHE_NAME, formats: BUSINESS_LOGO_FORMATS, pattern: LOGO_PATH, request })
