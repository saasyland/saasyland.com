import type { models } from "@polar-sh/sdk/2026-10"

import { POLAR } from "~/src/integrations/polar/polar.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import type { Testing } from "~/src/modules/_core/types/testing"
import { polarDoubleZodSchemas } from "~/src/modules/_core/zod/polar-double"

import { omit } from "~/src/lib/collections/omit"
import { notFound, readsBody, respond } from "~/src/lib/testing/mocks/polar-http"

export const POLAR_LICENSE_KEYS_API = {
  LICENSE_KEY_VALIDATION: "/v1/license-keys/validate",
} as const

export const polarLicenseKeyEndpoints = (licenseKeys: Map<string, models.LicenseKeyWithActivations>): readonly Testing["endpoint"][] => {
  const validateLicenseKey = readsBody({
    answer: ({ data }) => {
      const licenseKey = [...licenseKeys.values()].find(({ key }) => key === data.key)
      if (licenseKey?.status === POLAR.LICENSE_KEY_STATUS.GRANTED) {
        return respond({
          body: {
            ...omit({ keys: ["activations"], object: licenseKey }),
            activation: null,
            status: POLAR.LICENSE_KEY_STATUS.GRANTED,
          } satisfies models.ValidatedLicenseKey,
          status: HTTP.STATUS.OK,
        })
      }

      return notFound()
    },

    schema: polarDoubleZodSchemas.licenseKeyValidate,
  })

  return [
    {
      method: HTTP.METHOD.POST,
      pattern: new URLPattern({ pathname: POLAR_LICENSE_KEYS_API.LICENSE_KEY_VALIDATION }),
      respond: validateLicenseKey,
      scope: POLAR.SCOPE.LICENSE_KEYS,
    },
  ]
}
