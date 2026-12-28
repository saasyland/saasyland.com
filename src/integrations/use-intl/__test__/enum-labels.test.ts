import { describe, expect, it } from "vite-plus/test"

import { AUTH_LABELS } from "~/src/integrations/use-intl/__test__/auth.labels"
import { CONTENT_LABELS } from "~/src/integrations/use-intl/__test__/content.labels"
import { COURSES_LABELS } from "~/src/integrations/use-intl/__test__/courses.labels"
import { LANDING_LABELS } from "~/src/integrations/use-intl/__test__/landing.labels"
import { LICENSE_LABELS } from "~/src/integrations/use-intl/__test__/license.labels"
import { PAYMENTS_LABELS } from "~/src/integrations/use-intl/__test__/payments.labels"
import { PRODUCTS_LABELS } from "~/src/integrations/use-intl/__test__/products.labels"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ADMIN_NAVIGATION } from "~/src/modules/_core/constants/admin-navigation"
import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { SITE_NAVIGATION } from "~/src/modules/_core/constants/site-navigation"

import { loadLocaleMessages } from "~/src/lib/translations/i18n-messages"

const ENUM_LABELS = [
  { keys: SITE_NAVIGATION.FOOTER.map(({ key }) => key), labels: "components.custom.footer.columns" },
  { keys: SITE_NAVIGATION.FOOTER.flatMap(({ sections = [] }) => sections), labels: "components.custom.footer.links" },
  { keys: Object.values(ERROR_CODES), labels: "errors.codes" },
  { keys: ADMIN_NAVIGATION.GROUPS.map(({ key }) => key), labels: "pages.admin.sidebar.groups" },
  ...AUTH_LABELS,
  ...CONTENT_LABELS,
  ...COURSES_LABELS,
  ...LANDING_LABELS,
  ...LICENSE_LABELS,
  ...PAYMENTS_LABELS,
  ...PRODUCTS_LABELS,
].toSorted((first, second) => first.labels.localeCompare(second.labels))

describe("the labels of stored values", () => {
  it.each(ENUM_LABELS)("labels every value shown from $labels in every locale", ({ keys, labels }) => {
    for (const locale of I18N.SUPPORTED_LOCALES) {
      const messages = loadLocaleMessages({ locale })

      for (const key of keys) {
        expect(messages).toHaveProperty(`${labels}.${key}`.split("."), expect.stringMatching(/\S/u))
      }
    }
  })
})
