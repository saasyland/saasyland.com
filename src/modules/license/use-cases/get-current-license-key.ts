import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"

import { LICENSE_POLL_MS, LICENSE_QUERY_KEYS } from "~/src/modules/license/license.constants"
import { getLicense } from "~/src/modules/license/use-cases/get-license"

export const getCurrentLicenseKey = createServerFn({ method: "GET" })
  .middleware([authorized()])
  .handler(async ({ context: { auth } }): Promise<{ readonly isPending: boolean; readonly key?: string }> => {
    if (auth.user.emailVerified) {
      const license = await getLicense(auth.user.id)

      return license?.key ? { isPending: false, key: license.key } : { isPending: Boolean(license) }
    }

    return { isPending: false }
  })

export const currentLicenseKeyQuery = queryOptions({ queryFn: () => getCurrentLicenseKey(), queryKey: LICENSE_QUERY_KEYS.KEY })

export const licenseKeySetupQuery = queryOptions({
  ...currentLicenseKeyQuery,
  refetchInterval: ({ state }) => (state.data?.isPending === true ? LICENSE_POLL_MS.KEY : false),
})
