import type { JSX } from "react"

import { useLocation } from "@tanstack/react-router"

import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"

import { AFFILIATE_PROGRAM } from "~/src/data/affiliates"
import { FEATURE_STATUS } from "~/src/data/navigation.constants"

import { AffiliatePixel } from "~/src/presentation/components/custom/affiliates/affiliate-pixel"

export const AffiliateReferral = (): JSX.Element | undefined => {
  const isReferred = useLocation({ select: ({ search }) => AFFONSO.REFERRAL_PARAMS.some((parameter) => Object.hasOwn(search, parameter)) })

  if (AFFILIATE_PROGRAM === FEATURE_STATUS.AVAILABLE && isReferred) {
    return <AffiliatePixel />
  }
}
