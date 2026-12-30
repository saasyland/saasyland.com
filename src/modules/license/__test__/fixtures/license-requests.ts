import { vi } from "vite-plus/test"

import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"
import { currentLicenseKeyQuery } from "~/src/modules/license/use-cases/get-current-license-key"

import { present } from "~/src/lib/testing/lib/present"

export const licenseRequest = vi.mocked(present(currentLicenseQuery.queryFn))

export const licenseKeyRequest = vi.mocked(present(currentLicenseKeyQuery.queryFn))
