import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { FEATURE } from "~/src/modules/_core/constants/feature"

export const AFFONSO = {
  METADATA_KEY: "affonso_referral",
  PIXEL_URL: "https://affonso.io/js/pixel.min.js",
  PORTAL_URL: "https://saasyland.affonso.io",
  PROGRAM: FEATURE.STATUS.ARRIVING,
  QUERY_KEYS: { PROGRAM: ["affonso", "programId"] },
  REFERRAL_COOKIE: "affonso_referral",
  REFERRAL_PARAMS: ["affonso", "atp", "aff", "via", "ref"],
  TERMS: {
    COMMISSION_PERCENT: 30,
    COOKIE_DAYS: 60,
    HOLD_DAYS: 60,
    MINIMUM_PAYOUT: 50,
    PAYOUT_CURRENCY: DEFAULT_CURRENCY.CODE,
  },
} as const
