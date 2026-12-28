import { type NumberFormatOptions, NumberFormatter, NumberParser } from "@internationalized/number"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import type { Order } from "~/src/modules/order/order.types"

const amountFormat = ({ currency }: Order["money"]): NumberFormatOptions => ({ ...I18N.FORMATS.number.currency, currency })

export const newRefund = ({
  locale,
  refundable,
}: {
  readonly locale: I18n["locale"]
  readonly refundable: Order["money"]
}): Order["refundForm"] => ({
  amount: new NumberFormatter(locale, amountFormat(refundable)).format(refundable.amount),
  comment: "",
  reason: POLAR.REFUND.REASON.CUSTOMER_REQUEST,
})

export const refundTerms = ({
  locale,
  refundForm: { amount, comment, reason },
  refundable,
}: {
  readonly locale: I18n["locale"]
  readonly refundForm: Order["refundForm"]
  readonly refundable: Order["money"]
}): Order["refundTerms"] => ({
  amount: new NumberParser(locale, amountFormat(refundable)).parse(amount),
  ...(Boolean(comment.trim()) && { comment }),
  reason,
})
