import type { RouteComponent } from "@tanstack/react-router"

export const routePage = ({ options }: { readonly options: { readonly component?: RouteComponent } }): RouteComponent => {
  if (!options.component) {
    throw new Error("The route has no page component")
  }

  return options.component
}
