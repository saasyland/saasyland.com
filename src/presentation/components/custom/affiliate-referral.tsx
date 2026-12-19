import type { JSX } from "react"

import { useLocation } from "@tanstack/react-router"

import { AFFILIATE_PROGRAM } from "~/src/data/affiliates"
import { FEATURE_STATUS } from "~/src/data/navigation.constants"

import { isReferral } from "~/src/lib/affiliate-referral"

import { AffiliatePixel } from "~/src/presentation/components/custom/affiliate-pixel"

export const AffiliateReferral = (): JSX.Element | undefined => {
  const isReferred = useLocation({ select: isReferral })

  if (AFFILIATE_PROGRAM !== FEATURE_STATUS.AVAILABLE || !isReferred) {
    return
  }

  return <AffiliatePixel />
}
