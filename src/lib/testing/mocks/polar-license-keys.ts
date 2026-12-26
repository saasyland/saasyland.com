import type { models } from "@polar-sh/sdk/2026-10"

import { POLAR_LICENSE_KEY_STATUS, POLAR_SCOPE } from "~/src/integrations/polar/polar.constants"

import { HTTP_METHOD, HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { omit } from "~/src/lib/collections/omit"
import { type Endpoint, notFound, readsBody, respond } from "~/src/lib/testing/mocks/polar-http"
import { licenseKeyValidateSchema } from "~/src/lib/testing/mocks/polar-requests"

export const POLAR_LICENSE_KEYS_API = {
  LICENSE_KEY_VALIDATION: "/v1/license-keys/validate",
} as const

export const polarLicenseKeyEndpoints = (licenseKeys: Map<string, models.LicenseKeyWithActivations>): readonly Endpoint[] => {
  const validateLicenseKey = readsBody({
    answer: ({ data }) => {
      const licenseKey = [...licenseKeys.values()].find(({ key }) => key === data.key)
      if (licenseKey?.status === POLAR_LICENSE_KEY_STATUS.GRANTED) {
        return respond({
          body: {
            ...omit({ keys: ["activations"], object: licenseKey }),
            activation: null,
            status: POLAR_LICENSE_KEY_STATUS.GRANTED,
          } satisfies models.ValidatedLicenseKey,
          status: HTTP_STATUS.OK,
        })
      }

      return notFound()
    },

    schema: licenseKeyValidateSchema,
  })

  return [
    {
      method: HTTP_METHOD.POST,
      pattern: new URLPattern({ pathname: POLAR_LICENSE_KEYS_API.LICENSE_KEY_VALIDATION }),
      respond: validateLicenseKey,
      scope: POLAR_SCOPE.LICENSE_KEYS,
    },
  ]
}
