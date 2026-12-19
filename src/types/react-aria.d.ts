import "react-aria-components"

import type { NavigateOptions, ToOptions } from "@tanstack/react-router"

declare module "react-aria-components" {
  interface RouterConfig {
    href: ToOptions | string
    routerOptions: Omit<NavigateOptions, keyof ToOptions>
  }
}
