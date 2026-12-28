import type { JSX } from "react"

import { useLocation } from "@tanstack/react-router"

import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"

import { isAvailable } from "~/src/modules/_core/utils/feature"

import { AffiliatePixel } from "~/src/presentation/components/custom/affiliates/affiliate-pixel"

export const AffiliateReferral = (): JSX.Element | undefined => {
  const isReferred = useLocation({ select: ({ search }) => AFFONSO.REFERRAL_PARAMS.some((parameter) => Object.hasOwn(search, parameter)) })

  if (isAvailable(AFFONSO.PROGRAM) && isReferred) {
    return <AffiliatePixel />
  }
}
