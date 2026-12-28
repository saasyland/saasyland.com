import { createFileRoute } from "@tanstack/react-router"

import { serveCourseSitemap } from "~/src/modules/course/course.delivery"

import { methodNotAllowed } from "~/src/lib/http/http"

export const Route = createFileRoute("/(sitemaps)/sitemap-courses.xml")({
  server: { handlers: { ANY: methodNotAllowed, GET: serveCourseSitemap } },
})
