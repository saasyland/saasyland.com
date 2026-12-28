import { oneFormatter } from "~/src/lib/lint/formatters"
import { createRuleTester } from "~/src/lib/testing/lib/rule-tester"

const format = { messageId: "format" }

const formatter = { messageId: "formatter" }

const ruleTester = createRuleTester()

ruleTester.run("one-formatter", oneFormatter, {
  invalid: [
    { code: 'const price = format.number(amount, "price")', errors: [format] },
    { code: "const price = format.number(amount, { maximumFractionDigits: 0 })", errors: [format] },
    { code: 'const day = format.date({ format: "date", value })', errors: [format] },
    { code: 'const price = format.currency({ amount, format: { style: "currency" } })', errors: [format] },
    { code: 'import { useFormatter, useTranslations } from "use-intl/react"', errors: [formatter] },
    { code: 'import { createFormatter } from "use-intl"', errors: [formatter] },
    { code: "const price = new Intl.NumberFormat(locale).format(amount)", errors: [formatter] },
    { code: "const dates = new Intl.DateTimeFormat(locale)", errors: [formatter] },
    { code: "const day = date.toLocaleDateString(locale)", errors: [formatter] },
    { code: "const total = amount.toLocaleString()", errors: [formatter] },
    { code: 'import { useFormatter } from "use-intl/react"', errors: [formatter], filename: "/app/src/hooks/__test__/use-day.test.ts" },
  ],
  valid: [
    "const price = format.number(amount, I18N.FORMATS.number.price)",
    "const price = format.number(amount, { ...I18N.FORMATS.number.price, currency })",
    "const day = format.date({ format: I18N.FORMATS.dateTime.date, value })",
    "const moment = format.date({ value })",
    "const today = clock.date(value)",
    "const label = shorten(text, { length: 10 })",
    'import { useFormat } from "~/src/hooks/intl/use-format"',
    "const zone = new Intl.DateTimeFormat(locale, { timeZone }).resolvedOptions().timeZone",
    "const parts = new Intl.NumberFormat(locale).formatToParts(sample)",
    "const collator = new Intl.Collator(locale)",
    { code: 'import { useFormatter } from "use-intl/react"', filename: "/app/src/hooks/intl/use-format.ts" },
    { code: 'import { createFormatter } from "use-intl"', filename: "/app/src/integrations/use-intl/i18n.format.ts" },
    { code: "const expected = new Intl.NumberFormat(locale).format(3)", filename: "/app/src/modules/order/__test__/order.test.ts" },
  ],
})
