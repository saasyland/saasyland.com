import { createFileRoute } from "@tanstack/react-router"

import { serveBusinessLogo } from "~/src/modules/business-profile/business-profile.delivery"

import { methodNotAllowed } from "~/src/lib/http/http"

export const Route = createFileRoute("/media/logos/$")({
  server: { handlers: { ANY: methodNotAllowed, GET: serveBusinessLogo } },
})
