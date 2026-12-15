import type { models } from "@polar-sh/sdk/2026-10"
import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { polar } from "~/src/integrations/polar/polar.config"

import {
  LICENSE_ACTIVATIONS_TIMEOUT_SECONDS,
  LICENSE_ACTIVATION_LIMITS,
  LICENSE_QUERY_KEYS,
  type LicenseTier,
} from "~/src/modules/license/license.constants"
import { getLicense } from "~/src/modules/license/use-cases/get-license"

type CurrentLicenseActivations =
  | { readonly activations: models.LicenseKeyActivationBase[]; readonly limitActivations: number | null }
  | { readonly activations: models.LicenseKeyActivationBase[]; readonly limitActivations: number; readonly unavailable: true }

export const getCurrentLicenseActivations = createServerFn({ method: "GET" })
  .middleware([authorized()])
  .handler(async ({ context }): Promise<CurrentLicenseActivations> => {
    const license = await getLicense(context.auth.user.id)
    if (typeof license?.polarLicenseKeyId !== "string" || license.polarLicenseKeyId.length === 0) {
      return { activations: [], limitActivations: 0 }
    }
    try {
      const { activations, limit_activations: limitActivations } = await polar.licenseKeys.get(license.polarLicenseKeyId, {
        timeout: LICENSE_ACTIVATIONS_TIMEOUT_SECONDS,
      })
      return { activations, limitActivations }
    } catch (error) {
      console.error(`[license] Polar did not return the machines of licence key ${license.polarLicenseKeyId}`, error)
      return { activations: [], limitActivations: LICENSE_ACTIVATION_LIMITS[license.tier], unavailable: true }
    }
  })

interface IssuedLicenseKey {
  readonly polarLicenseKeyId: string
  readonly tier: LicenseTier
}

export const licenseActivationsQuery = ({ polarLicenseKeyId, tier }: IssuedLicenseKey) =>
  queryOptions({
    queryFn: ({ signal }) => getCurrentLicenseActivations({ signal }),
    queryKey: [...LICENSE_QUERY_KEYS.ACTIVATIONS, polarLicenseKeyId, tier],
  })
