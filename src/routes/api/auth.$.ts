import { createFileRoute } from "@tanstack/react-router"

import { handleAuthRequest } from "~/src/integrations/better-auth/auth.handler"

export const Route = createFileRoute("/api/auth/$")({
  server: { handlers: { GET: handleAuthRequest, POST: handleAuthRequest } },
})
