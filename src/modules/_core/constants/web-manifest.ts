import { HTTP } from "~/src/modules/_core/constants/http"
import { SEO } from "~/src/modules/_core/constants/seo"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"

export const WEB_MANIFEST = {
  ICONS: [{ PATH: `${STATIC_FILES.PATH_PREFIX.IMAGES}icon-192.${SEO.SOCIAL_IMAGE.FORMAT}`, SIZE: 192 }, SEO.ORGANIZATION_LOGO],
  PATH: "/manifest.webmanifest",
  TYPE: HTTP.CONTENT_TYPE.WEB_MANIFEST,
} as const
