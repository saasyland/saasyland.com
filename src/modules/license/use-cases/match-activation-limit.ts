import "@tanstack/react-start/server-only"

import { polar } from "~/src/integrations/polar/polar.config"

import { LICENSE_ACTIVATION_LIMITS } from "~/src/modules/license/license.constants"
import { hasIssuedKey } from "~/src/modules/license/license.summary"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import type { User } from "~/src/modules/user/user.types"

export const matchActivationLimit = async (userId: User["select"]["id"]): Promise<void> => {
  const current = await getLicense(userId)

  if (hasIssuedKey(current)) {
    await polar.licenseKeys.update(current.polarLicenseKeyId, { limit_activations: LICENSE_ACTIVATION_LIMITS[current.tier] })
  }
}
