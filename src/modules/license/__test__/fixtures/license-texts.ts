import { createTranslator } from "use-intl"

import { formattedText, matchableText, matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { TIER_FEATURE_VALUES } from "~/src/modules/_core/constants/tier-feature-values"
import type { License } from "~/src/modules/license/license.types"

import pricingMessages from "~/messages/en-US/components.custom.pricing.json"
import licenseMessages from "~/messages/en-US/pages.license.json"

export const buyNoticeText = (notice: "consent" | "refund"): string =>
  matchedText(
    createTranslator({ locale: I18N.DEFAULT_LOCALE, messages: licenseMessages }).markup(`buy.notice.${notice}`, {
      days: REFUND_TERMS.WITHDRAWAL_DAYS,
      refunds: (chunks) => chunks,
    }),
  )

export const featureText = (message: string): string =>
  matchedText(
    createTranslator({ locale: I18N.DEFAULT_LOCALE, messages: { message } }).markup("message", {
      ...TIER_FEATURE_VALUES,
      code: (chunks) => chunks,
    }),
  )

export const forTier = ({ message, tier }: { readonly message: string; readonly tier: License["select"]["tier"] }): string =>
  formattedText({ message, values: { tier: pricingMessages.tiers[tier].name } })

export const paragraphOf = (text: string) => (_: string, element: Element | null) =>
  element?.tagName === "P" && matchedText(element.textContent) === text

export const unusedMachinesText = (limit: number): string =>
  matchableText({ message: licenseMessages.activations.count, values: { limit, used: 0 } })
