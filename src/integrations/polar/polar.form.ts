import { parseDate } from "@internationalized/date"
import { NumberParser } from "@internationalized/number"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import type { Polar } from "~/src/integrations/polar/polar.types"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

export const newDiscount = (): Polar["discountForm"] => ({
  amount: "",
  amountType: POLAR.DISCOUNT.TYPE.PERCENTAGE,
  code: "",
  duration: POLAR.DISCOUNT.DURATION.ONCE,
  endsOn: "",
  maxRedemptions: "",
  months: "",
  name: "",
})

const endOfDay = ({ date, timeZone }: { readonly date: string; readonly timeZone: string }): string =>
  new Date(parseDate(date).add({ days: 1 }).toDate(timeZone).getTime() - 1).toISOString()

export const discountTerms = ({
  discountForm: { amount, endsOn, maxRedemptions, months, ...discount },
  locale,
  timeZone,
}: {
  readonly discountForm: Polar["discountForm"]
  readonly locale: I18n["locale"]
  readonly timeZone: string
}): Polar["createDiscount"] => ({
  ...discount,
  amount: new NumberParser(locale, POLAR.AMOUNT_INPUT_FORMATS[discount.amountType]).parse(amount),
  ...(Boolean(endsOn) && { endsAt: endOfDay({ date: endsOn, timeZone }) }),
  ...(Boolean(maxRedemptions) && { maxRedemptions: Number(maxRedemptions) }),
  ...(discount.duration === POLAR.DISCOUNT.DURATION.REPEATING && Boolean(months) && { months: Number(months) }),
})
