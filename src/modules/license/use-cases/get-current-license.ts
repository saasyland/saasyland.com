import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { signedIn } from "~/src/integrations/better-auth/auth.middleware"

import { HTTP } from "~/src/modules/_core/constants/http"
import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { getLicense } from "~/src/modules/license/use-cases/get-license"

import { omit } from "~/src/lib/collections/omit"

export const getCurrentLicense = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([signedIn])
  .handler(async ({ context }) => {
    const row = await getLicense(context.auth.user.id)

    if (row) {
      return { license: omit({ keys: ["key"], object: row }) }
    }

    return { license: undefined }
  })

export const currentLicenseQuery = queryOptions({ queryFn: () => getCurrentLicense(), queryKey: LICENSE.QUERY_KEYS.CURRENT })

const setupPollInterval = (
  license: Pick<License["select"], "activatedAt" | "deliveredAt" | "polarLicenseKeyId" | "status"> | undefined,
): number | false => {
  if (license?.status !== LICENSE.STATUS.ACTIVE) {
    return false
  }

  if (license.polarLicenseKeyId) {
    return license.activatedAt && license.deliveredAt ? false : LICENSE.POLL_MS.SETUP
  }

  return LICENSE.POLL_MS.KEY
}

export const licenseSetupQuery = queryOptions({
  ...currentLicenseQuery,
  refetchInterval: ({ state }) => setupPollInterval(state.data?.license),
})
