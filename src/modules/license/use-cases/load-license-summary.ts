import type { QueryClient } from "@tanstack/react-query"

import { hasIssuedKey } from "~/src/modules/license/license.summary"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"
import { licenseActivationsQuery } from "~/src/modules/license/use-cases/get-current-license-activations"

import { attemptAsync } from "~/src/lib/errors/result"

export const loadLicenseSummary = async ({ queryClient }: { readonly queryClient: QueryClient }): Promise<void> => {
  const { license } = await queryClient.query({ ...currentLicenseQuery, staleTime: "static" })
  if (hasIssuedKey(license)) {
    void attemptAsync(() => queryClient.query({ ...licenseActivationsQuery(license), staleTime: "static" }))
  }
}
