import { createFileRoute } from "@tanstack/react-router"

import { serveBundle } from "~/src/modules/license/license.delivery"

import { methodNotAllowed } from "~/src/lib/http/http"

export const Route = createFileRoute("/bundles/$")({
  server: { handlers: { ANY: methodNotAllowed, GET: serveBundle } },
})
