import { type Messages, createTranslator } from "use-intl"
import { describe, expect, it } from "vite-plus/test"

import { getTestNamespace } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { TIMEZONES } from "~/src/modules/_core/constants/timezone"

const DATE_FIELDS = new Set(["dateStyle", "day", "era", "month", "weekday", "year"])
const TIME_FIELDS = new Set(["dayPeriod", "fractionalSecondDigits", "hour", "minute", "second", "timeStyle"])
const INSTANT = new Date("2025-01-01T12:00:00Z")

describe("I18N.FORMATS", () => {
  it.each(Object.entries(I18N.FORMATS.dateTime))(
    "%s formats a date or a time, never both, because engines join the two differently",
    (_, options) => {
      const fields = Object.keys(options)

      expect([DATE_FIELDS, TIME_FIELDS].filter((kind) => fields.some((field) => kind.has(field)))).toHaveLength(1)
    },
  )

  it.each(I18N.SUPPORTED_LOCALES)("common.dateTime in %s joins the date and the time in every time zone as the engine does", (locale) => {
    const messages = getTestNamespace({ locale, namespace: NAMESPACES.COMMON })

    for (const { iana: timeZone } of TIMEZONES) {
      const t = createTranslator<Messages>({ formats: I18N.FORMATS, locale, messages, timeZone })
      const engine = new Intl.DateTimeFormat(locale, { ...I18N.FORMATS.dateTime.date, ...I18N.FORMATS.dateTime.time, timeZone })

      expect(t("dateTime", { value: INSTANT })).toBe(engine.format(INSTANT))
    }
  })
})
