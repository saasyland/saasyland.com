import { createFileRoute } from "@tanstack/react-router"

import { serveAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.delivery"

import { methodNotAllowed } from "~/src/lib/http/http"

export const Route = createFileRoute("/media/downloads/$")({
  server: { handlers: { ANY: methodNotAllowed, GET: serveAttachment } },
})
