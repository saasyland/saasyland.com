import * as zod from "zod"

import { unescapeXml } from "~/src/lib/seo/sitemap"

const sitemapEntry = zod.object({ location: zod.string().transform(unescapeXml), modified: zod.string().default("") })

export const indexnowZodSchemas = {
  sitemapEntry,
}
