import { renderHook } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { TESTING } from "~/src/modules/_core/constants/testing"

import { useFormat } from "~/src/hooks/intl/use-format"

import { TestMessages } from "~/src/lib/testing/render/test-messages"

const MOMENT = "2026-12-27T14:05:00.000Z"

const formatIn = (locale: I18n["locale"]) =>
  renderHook(useFormat, { wrapper: ({ children }) => <TestMessages locale={locale}>{children}</TestMessages> }).result.current

describe(useFormat, () => {
  it.each([
    { format: I18N.FORMATS.dateTime.calendarDate, text: "Dec 27, 2026" },
    { format: I18N.FORMATS.dateTime.calendarDateLong, text: "December 27, 2026" },
    { format: I18N.FORMATS.dateTime.calendarDay, text: "Dec 27" },
    { format: I18N.FORMATS.dateTime.calendarMonth, text: "Dec 2026" },
    { format: I18N.FORMATS.dateTime.calendarMonthLong, text: "December 2026" },
    { format: I18N.FORMATS.dateTime.calendarWeekday, text: "Sunday, December 27" },
    { format: I18N.FORMATS.dateTime.calendarWeekdayLong, text: "Sunday, December 27, 2026" },
    { format: I18N.FORMATS.dateTime.clock, text: "2:05 PM" },
    { format: I18N.FORMATS.dateTime.date, text: "Dec 27, 2026" },
    { format: I18N.FORMATS.dateTime.time, text: "2:05 PM UTC" },
  ] as const)("writes a date in the format $format", ({ format, text }) => {
    expect(formatIn(I18N.SUPPORTED_LOCALE.EN_US).date({ format, value: MOMENT })).toBe(text)
  })

  it.each([
    { locale: I18N.SUPPORTED_LOCALE.EN_US, text: "Dec 27, 2026, 2:05 PM UTC" },
    { locale: I18N.SUPPORTED_LOCALE.JA_JP, text: "2026年12月27日 14:05 UTC" },
    { locale: I18N.SUPPORTED_LOCALE.PL_PL, text: "27 gru 2026, 14:05 UTC" },
  ])("writes a date with its time in $locale when no format is given", ({ locale, text }) => {
    expect(formatIn(locale).date({ value: MOMENT })).toBe(text)
  })

  it("writes the same text for an ISO string, a date and a number of milliseconds", () => {
    const { date } = formatIn(I18N.DEFAULT_LOCALE)

    expect(date({ value: new Date(MOMENT) })).toBe(date({ value: MOMENT }))
    expect(date({ value: Date.parse(MOMENT) })).toBe(date({ value: MOMENT }))
  })

  it("writes a time in another time zone when one is given", () => {
    expect(formatIn(I18N.DEFAULT_LOCALE).date({ format: I18N.FORMATS.dateTime.time, timeZone: "Asia/Tokyo", value: MOMENT })).toBe(
      "11:05 PM GMT+9",
    )
  })

  it.each([
    { amount: 1249.5, format: I18N.FORMATS.number.currency, text: "€1,249.50" },
    { amount: 249, format: I18N.FORMATS.number.currency, text: "€249.00" },
    { amount: 249, format: I18N.FORMATS.number.price, text: "€249" },
    { amount: 249.5, format: I18N.FORMATS.number.price, text: "€249.50" },
    { amount: 12_400, format: I18N.FORMATS.number.compactCurrency, text: "€12K" },
  ] as const)("writes $amount euros in the format $format", ({ amount, format, text }) => {
    expect(formatIn(I18N.SUPPORTED_LOCALE.EN_US).currency({ amount, currency: TESTING.CURRENCY.EURO, format })).toBe(text)
  })

  it("writes an amount without a currency in the store's currency, to the cent", () => {
    expect(formatIn(I18N.SUPPORTED_LOCALE.EN_US).currency({ amount: 99 })).toBe("$99.00")
  })
})
