import type { JSX } from "react"

import { useFormatter } from "use-intl/react"

import { CURRENCY_FORMAT } from "~/src/modules/_core/constants/pricing"

import { AFFILIATE_TERMS } from "~/src/data/affiliates"

import { InlineCode } from "~/src/presentation/components/custom/inline-code"

export type Fact = number | string | readonly string[]

const UNIT_FORMATS = {
  count: {},
  currency: CURRENCY_FORMAT,
  day: { style: "unit", unit: "day", unitDisplay: "long" },
  hour: { style: "unit", unit: "hour", unitDisplay: "long" },
  millisecond: { style: "unit", unit: "millisecond", unitDisplay: "short" },
  minute: { style: "unit", unit: "minute", unitDisplay: "long" },
  payout: { currency: AFFILIATE_TERMS.PAYOUT_CURRENCY, style: "currency", trailingZeroDisplay: "stripIfInteger" },
  percent: { style: "unit", unit: "percent" },
  second: { style: "unit", unit: "second", unitDisplay: "long" },
} as const satisfies Record<string, Intl.NumberFormatOptions>

export type FactUnit = keyof typeof UNIT_FORMATS

interface FactValueProps {
  readonly unit?: FactUnit | undefined
  readonly value: Fact
}

export const FactValue = ({ unit = "count", value }: FactValueProps): JSX.Element => {
  const format = useFormatter()

  if (typeof value === "number") {
    return <span className="whitespace-nowrap">{format.number(value, UNIT_FORMATS[unit])}</span>
  }

  if (typeof value === "string") {
    return <InlineCode>{value}</InlineCode>
  }

  return <>{format.list(value.map((item) => <InlineCode key={item}>{item}</InlineCode>))}</>
}
