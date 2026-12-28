import type { ReactNode } from "react"

import compile from "@eloqnt/icu-minify/compile"
import { type Messages, createTranslator } from "use-intl"

import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { CLI } from "~/src/modules/_core/constants/cli"
import { PRICING } from "~/src/modules/_core/constants/pricing"
import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { LICENSE } from "~/src/modules/license/license.constants"

const TEXT_KEY = "text"

const POST_TEXT_VALUES: Readonly<Record<string, number | string>> = {
  ...REPOSITORY_FACTS,
  ...CLI.GENERATION_VALUES,
  ...PRICING.TIER_SUPPORT_VALUES,
  affiliateHoldDays: AFFONSO.TERMS.HOLD_DAYS,
  affiliateProgram: AFFONSO.PROGRAM,
  billingGeneration: CLI.BILLING_GENERATION,
  refundWithdrawalDays: REFUND_TERMS.WITHDRAWAL_DAYS,
  ...Object.fromEntries(LICENSE.TIERS.map((tier) => [`${tier}Machines`, LICENSE.ACTIVATION_LIMITS[tier]])),
}

interface PostText {
  readonly locale: I18n["locale"]
  readonly text: string
  readonly values?: Readonly<Record<string, string>>
}

const translator = ({ locale, text }: PostText) => createTranslator<Messages>({ locale, messages: { [TEXT_KEY]: compile(text) } })

export const formatPostText = (post: PostText): string => translator(post)(TEXT_KEY, { ...POST_TEXT_VALUES, ...post.values })

export const formatPostRichText = (post: PostText & { readonly tags?: Readonly<Record<string, () => ReactNode>> }): ReactNode =>
  translator(post).rich(TEXT_KEY, { ...POST_TEXT_VALUES, ...post.values, ...post.tags })
