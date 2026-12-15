import "@tanstack/react-router"

import type { Permission } from "~/src/integrations/better-auth/auth.access"

declare module "@tanstack/react-router" {
  interface Register {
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
