import { LICENSE_KEY_PENDING, LICENSE_STATUS } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"

type LicenseKeyState = Pick<License["select"], "polarLicenseKeyId" | "status">

export type LicenseSummaryStatus = License["select"]["status"] | typeof LICENSE_KEY_PENDING

export const hasIssuedKey = <Licence extends LicenseKeyState>(
  license?: Licence,
): license is Licence & { readonly polarLicenseKeyId: NonNullable<License["select"]["polarLicenseKeyId"]> } =>
  license?.status === LICENSE_STATUS.ACTIVE && Boolean(license.polarLicenseKeyId)

export const licenseSummaryStatus = (license: LicenseKeyState): LicenseSummaryStatus => {
  if (license.status === LICENSE_STATUS.ACTIVE) {
    return hasIssuedKey(license) ? LICENSE_STATUS.ACTIVE : LICENSE_KEY_PENDING
  }

  return license.status
}
