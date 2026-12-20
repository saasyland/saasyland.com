import type { QueryClient } from "@tanstack/react-query"

import { currentLicenseKeyQuery } from "~/src/modules/license/use-cases/get-current-license-key"

import { loadLicenseSummary } from "~/src/lib/license-summary"

export const loadLicenseOverview = ({ queryClient }: { readonly queryClient: QueryClient }): Promise<unknown> =>
  Promise.all([loadLicenseSummary({ queryClient }), queryClient.query({ ...currentLicenseKeyQuery, staleTime: "static" })])
