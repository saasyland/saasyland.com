import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { signedIn } from "~/src/integrations/better-auth/auth.middleware"
import { polar } from "~/src/integrations/polar/polar.config"

import { HTTP } from "~/src/modules/_core/constants/http"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { getLicense } from "~/src/modules/license/use-cases/get-license"

import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"

export const getCurrentLicenseActivations = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([signedIn])
  .handler(async ({ context }) => {
    const license = await getLicense(context.auth.user.id)
    if (!license?.polarLicenseKeyId) {
      return { activations: [], limitActivations: 0, outcome: READ_OUTCOME.READY }
    }

    const { polarLicenseKeyId, tier } = license
    const machines = await attemptAsync(() => polar.licenseKeys.get(polarLicenseKeyId, { timeout: LICENSE.ACTIVATIONS_TIMEOUT_SECONDS }))

    if (machines.ok) {
      return { activations: machines.value.activations, limitActivations: machines.value.limit_activations, outcome: READ_OUTCOME.READY }
    }

    logger.error({ details: { polarLicenseKeyId }, error: machines.error, event: LOG_EVENT.LICENSE.MACHINES })

    return { limitActivations: LICENSE.ACTIVATION_LIMITS[tier], outcome: READ_OUTCOME.UNAVAILABLE }
  })

export const licenseActivationsQuery = ({ polarLicenseKeyId, tier }: License["issuedKey"]) =>
  queryOptions({
    queryFn: () => getCurrentLicenseActivations(),
    queryKey: [...LICENSE.QUERY_KEYS.ACTIVATIONS, polarLicenseKeyId, tier],
  })
