import type { JSX } from "react"

import { useLocation } from "@tanstack/react-router"

import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"

import { AFFILIATE_PROGRAM } from "~/src/data/affiliates"
import { FEATURE_STATUS } from "~/src/data/navigation.constants"

import { AffiliatePixel } from "~/src/presentation/components/custom/affiliate-pixel"

const isReferral = ({ search }: { readonly search: object }): boolean =>
  AFFONSO.REFERRAL_PARAMS.some((param) => Object.hasOwn(search, param))

export const AffiliateReferral = (): JSX.Element | undefined => {
  const isReferred = useLocation({ select: isReferral })

  if (AFFILIATE_PROGRAM !== FEATURE_STATUS.AVAILABLE || !isReferred) {
    return
  }

  return <AffiliatePixel />
}
