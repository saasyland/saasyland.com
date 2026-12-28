import { createFileRoute } from "@tanstack/react-router"

import { redirectAfterAuth } from "~/src/integrations/better-auth/auth.routes"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

export const Route = createFileRoute("/auth/callback")({
  validateSearch: authZodSchemas.authSearch,
  beforeLoad: redirectAfterAuth,
})
