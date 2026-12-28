import type { JSX } from "react"

import type { QueryClient } from "@tanstack/react-query"
import type { LucideIcon } from "lucide-react"

import type { Auth } from "~/src/integrations/better-auth/auth.types"

import type { TimeSeries } from "~/src/modules/_core/types/time-series"

export interface Dashboard {
  panel: Dashboard["section"] & { readonly key: string; readonly Pending: () => JSX.Element }
  section: {
    readonly permission: Auth["permission"]
    readonly prefetch: (input: { readonly period: TimeSeries["period"]; readonly queryClient: QueryClient }) => Promise<unknown>
  }
  stat: Dashboard["section"] & {
    readonly icon: LucideIcon
    readonly label: string
    readonly to: string
    readonly Value: (props: { readonly period: TimeSeries["period"] }) => JSX.Element
  }
}
