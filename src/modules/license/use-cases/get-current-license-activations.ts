import type { models } from "@polar-sh/sdk/2026-10"
import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { polar } from "~/src/integrations/polar/polar.config"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { READ_OUTCOME } from "~/src/modules/_core/constants/outcome"
import {
  LICENSE_ACTIVATIONS_TIMEOUT_SECONDS,
  LICENSE_ACTIVATION_LIMITS,
  LICENSE_QUERY_KEYS,
  type LicenseTier,
} from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { getLicense } from "~/src/modules/license/use-cases/get-license"

import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"

type CurrentLicenseActivations =
  | {
      readonly activations: models.LicenseKeyActivationBase[]
      readonly limitActivations: number | null
      readonly outcome: typeof READ_OUTCOME.READY
    }
  | {
      readonly activations: models.LicenseKeyActivationBase[]
      readonly limitActivations: number
      readonly outcome: typeof READ_OUTCOME.UNAVAILABLE
    }

export const getCurrentLicenseActivations = createServerFn({ method: "GET" })
  .middleware([authorized()])
  .handler(async ({ context }): Promise<CurrentLicenseActivations> => {
    const license = await getLicense(context.auth.user.id)
    if (!license?.polarLicenseKeyId) {
      return { activations: [], limitActivations: 0, outcome: READ_OUTCOME.READY }
    }

    const { polarLicenseKeyId, tier } = license
    const machines = await attemptAsync(() => polar.licenseKeys.get(polarLicenseKeyId, { timeout: LICENSE_ACTIVATIONS_TIMEOUT_SECONDS }))

    if (machines.ok) {
      return { activations: machines.value.activations, limitActivations: machines.value.limit_activations, outcome: READ_OUTCOME.READY }
    }

    logger.error({ details: { polarLicenseKeyId }, error: machines.error, event: LOG_EVENT.LICENSE.MACHINES })

    return { activations: [], limitActivations: LICENSE_ACTIVATION_LIMITS[tier], outcome: READ_OUTCOME.UNAVAILABLE }
  })

export interface IssuedLicenseKey {
  readonly polarLicenseKeyId: NonNullable<License["select"]["polarLicenseKeyId"]>
  readonly tier: LicenseTier
}

export const licenseActivationsQuery = ({ polarLicenseKeyId, tier }: IssuedLicenseKey) =>
  queryOptions({
    queryFn: () => getCurrentLicenseActivations(),
    queryKey: [...LICENSE_QUERY_KEYS.ACTIVATIONS, polarLicenseKeyId, tier],
  })
