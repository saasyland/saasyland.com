import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { signedIn } from "~/src/integrations/better-auth/auth.middleware"

import { HTTP } from "~/src/modules/_core/constants/http"
import { LICENSE } from "~/src/modules/license/license.constants"
import { getLicense } from "~/src/modules/license/use-cases/get-license"

export const getCurrentLicenseKey = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([signedIn])
  .handler(async ({ context: { auth } }): Promise<{ readonly isPending: boolean; readonly key?: string }> => {
    if (auth.user.emailVerified) {
      const license = await getLicense(auth.user.id)

      return license?.key ? { isPending: false, key: license.key } : { isPending: Boolean(license) }
    }

    return { isPending: false }
  })

export const currentLicenseKeyQuery = queryOptions({ queryFn: () => getCurrentLicenseKey(), queryKey: LICENSE.QUERY_KEYS.KEY })

export const licenseKeySetupQuery = queryOptions({
  ...currentLicenseKeyQuery,
  refetchInterval: ({ state }) => (state.data?.isPending ? LICENSE.POLL_MS.KEY : false),
})
