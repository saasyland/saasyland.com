import type { models } from "@polar-sh/sdk/2026-10"
import * as zod from "zod"

import { type Endpoint, type EndpointCall, invalid, notFound, respond } from "~/src/platform/testing/mocks/polar-http"
import { licenseKeyValidateSchema } from "~/src/platform/testing/mocks/polar-requests"

import { POLAR_LICENSE_KEY_STATUS, POLAR_SCOPE } from "~/src/integrations/polar/polar.constants"

import { HTTP_METHOD, HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { omit } from "~/src/lib/omit"

export const POLAR_LICENSE_KEYS_API = {
  LICENSE_KEY_VALIDATION: "/v1/license-keys/validate",
} as const

export const polarLicenseKeyEndpoints = (licenseKeys: Map<string, models.LicenseKeyWithActivations>): readonly Endpoint[] => {
  const validateLicenseKey = async ({ request }: EndpointCall) => {
    const body = licenseKeyValidateSchema.safeParse(await request.json())
    if (!body.success) {
      return invalid({ issues: zod.prettifyError(body.error), location: "body" })
    }

    const licenseKey = [...licenseKeys.values()].find(({ key }) => key === body.data.key)
    if (licenseKey?.status !== POLAR_LICENSE_KEY_STATUS.GRANTED) {
      return notFound()
    }

    return respond({
      body: {
        ...omit({ keys: ["activations"], object: licenseKey }),
        activation: null,
        status: POLAR_LICENSE_KEY_STATUS.GRANTED,
      } satisfies models.ValidatedLicenseKey,
      status: HTTP_STATUS.OK,
    })
  }

  return [
    {
      method: HTTP_METHOD.POST,
      pattern: new URLPattern({ pathname: POLAR_LICENSE_KEYS_API.LICENSE_KEY_VALIDATION }),
      respond: validateLicenseKey,
      scope: POLAR_SCOPE.LICENSE_KEYS,
    },
  ]
}
