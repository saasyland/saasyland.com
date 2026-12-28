import type { LucideIcon } from "lucide-react"

import type { SiteNavigation } from "~/src/modules/_core/types/site-navigation"

export interface AppNavigation {
  entry: SiteNavigation["entry"] & { readonly icon: LucideIcon }
}
