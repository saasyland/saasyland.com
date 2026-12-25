import type { QueryClient } from "@tanstack/react-query"

import { LICENSE_KEY_PENDING, LICENSE_STATUS } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"
import { licenseActivationsQuery } from "~/src/modules/license/use-cases/get-current-license-activations"

import { attemptAsync } from "~/src/lib/result"

type LicenseKeyState = Pick<License["select"], "polarLicenseKeyId" | "status">

export type LicenseSummaryStatus = License["select"]["status"] | typeof LICENSE_KEY_PENDING

export const hasIssuedKey = <Licence extends LicenseKeyState>(
  license?: Licence,
): license is Licence & { readonly polarLicenseKeyId: string } =>
  license?.status === LICENSE_STATUS.ACTIVE && typeof license.polarLicenseKeyId === "string"

export const licenseSummaryStatus = (license: LicenseKeyState): LicenseSummaryStatus => {
  if (license.status === LICENSE_STATUS.ACTIVE) {
    return hasIssuedKey(license) ? LICENSE_STATUS.ACTIVE : LICENSE_KEY_PENDING
  }

  return license.status
}

export const loadLicenseSummary = async ({ queryClient }: { readonly queryClient: QueryClient }): Promise<void> => {
  const { license } = await queryClient.query({ ...currentLicenseQuery, staleTime: "static" })
  if (hasIssuedKey(license)) {
    void attemptAsync(() => queryClient.query({ ...licenseActivationsQuery(license), staleTime: "static" }))
  }
}
