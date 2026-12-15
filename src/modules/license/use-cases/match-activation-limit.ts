import "@tanstack/react-start/server-only"

import { polar } from "~/src/integrations/polar/polar.config"

import { LICENSE_ACTIVATION_LIMITS, LICENSE_STATUS } from "~/src/modules/license/license.constants"
import { getLicense } from "~/src/modules/license/use-cases/get-license"

export const matchActivationLimit = async (userId: string): Promise<void> => {
  const current = await getLicense(userId)

  if (current?.status !== LICENSE_STATUS.ACTIVE || current.polarLicenseKeyId === null) {
    return
  }

  await polar.licenseKeys.update(current.polarLicenseKeyId, { limit_activations: LICENSE_ACTIVATION_LIMITS[current.tier] })
}
