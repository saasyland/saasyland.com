import type { Permission } from "~/src/integrations/better-auth/auth.access"

import type { getRouter } from "~/src/router"

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>
    server: { requestContext: { nonce: string } }
  }
  interface StaticDataRouteOption {
    contentId?: string
    dark?: boolean
    namespaces?: readonly string[]
    permission?: Permission
    underHeader?: boolean
  }
}
