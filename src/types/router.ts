import type { Auth } from "~/src/integrations/better-auth/auth.types"

declare module "@tanstack/react-router" {
  interface Register {
    server: { requestContext: { nonce: string } }
  }
  interface StaticDataRouteOption {
    contentId?: string
    dark?: boolean
    namespace?: string
    permission?: Auth["permission"]
    sharedNamespaces?: readonly string[]
    underHeader?: boolean
  }
}
