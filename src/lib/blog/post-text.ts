import type { ReactNode } from "react"

import compile from "@eloqnt/icu-minify/compile"
import { type Messages, createTranslator } from "use-intl"

import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { LICENSE_ACTIVATION_LIMITS, LICENSE_TIERS } from "~/src/modules/license/license.constants"

import { AFFILIATE_PROGRAM, AFFILIATE_TERMS } from "~/src/data/affiliates"
import { CLI_GENERATION_VALUES } from "~/src/data/cli"
import { TIER_SUPPORT_VALUES } from "~/src/data/license"
import { BILLING_GENERATION } from "~/src/data/marketing"
import { REFUND_TERMS } from "~/src/data/refunds"

const TEXT_KEY = "text"

const POST_TEXT_VALUES: Readonly<Record<string, number | string>> = {
  ...REPOSITORY_FACTS,
  ...CLI_GENERATION_VALUES,
  ...TIER_SUPPORT_VALUES,
  affiliateHoldDays: AFFILIATE_TERMS.HOLD_DAYS,
  affiliateProgram: AFFILIATE_PROGRAM,
  billingGeneration: BILLING_GENERATION,
  refundWithdrawalDays: REFUND_TERMS.WITHDRAWAL_DAYS,
  ...Object.fromEntries(LICENSE_TIERS.map((tier) => [`${tier}Machines`, LICENSE_ACTIVATION_LIMITS[tier]])),
}

interface PostText {
  readonly locale: string
  readonly text: string
  readonly values?: Readonly<Record<string, string>>
}

const translator = ({ locale, text }: PostText) => createTranslator<Messages>({ locale, messages: { [TEXT_KEY]: compile(text) } })

export const formatPostText = (post: PostText): string => translator(post)(TEXT_KEY, { ...POST_TEXT_VALUES, ...post.values })

export const formatPostRichText = (post: PostText & { readonly tags?: Readonly<Record<string, () => ReactNode>> }): ReactNode =>
  translator(post).rich(TEXT_KEY, { ...POST_TEXT_VALUES, ...post.values, ...post.tags })
