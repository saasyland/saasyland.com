import { createFileRoute } from "@tanstack/react-router"

import { serveCover } from "~/src/modules/course/course.delivery"

import { methodNotAllowed } from "~/src/lib/http/http"

export const Route = createFileRoute("/media/covers/$")({
  server: { handlers: { ANY: methodNotAllowed, GET: serveCover } },
})
