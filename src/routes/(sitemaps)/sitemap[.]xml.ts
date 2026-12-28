import { createFileRoute } from "@tanstack/react-router"

import { methodNotAllowed } from "~/src/lib/http/http"
import { serveSitemapIndex } from "~/src/lib/seo/sitemap-index"

export const Route = createFileRoute("/(sitemaps)/sitemap.xml")({
  server: { handlers: { ANY: methodNotAllowed, GET: serveSitemapIndex } },
})
