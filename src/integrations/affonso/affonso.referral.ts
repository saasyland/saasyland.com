import "@tanstack/react-start/server-only"

import { getRequest } from "@tanstack/react-start/server"

import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"
import { affonsoZodSchemas } from "~/src/integrations/affonso/affonso.zod"

import { readCookie } from "~/src/lib/http/cookie"

export const affonsoReferralMetadata = (): Record<string, string> => {
  const referral = affonsoZodSchemas.referral.safeParse(
    readCookie({ header: getRequest().headers.get("cookie"), name: AFFONSO.REFERRAL_COOKIE }),
  )

  return referral.success ? { [AFFONSO.METADATA_KEY]: referral.data } : {}
}
