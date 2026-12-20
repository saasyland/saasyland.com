import "@tanstack/react-router"

declare module "@tanstack/react-router" {
  interface Register {
    server: { requestContext: { nonce: string } }
  }
  interface StaticDataRouteOption {
    contentId?: string
    dark?: boolean
    namespaces?: readonly string[]
    underHeader?: boolean
  }
}
