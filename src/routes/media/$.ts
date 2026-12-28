import { createFileRoute } from "@tanstack/react-router"

import { serveMedia } from "~/src/modules/video/video.delivery"

import { methodNotAllowed } from "~/src/lib/http/http"

export const Route = createFileRoute("/media/$")({
  server: { handlers: { ANY: methodNotAllowed, GET: serveMedia } },
})
