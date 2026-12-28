import type { ReactElement } from "react"

import { IntlProvider, createTranslator } from "use-intl"

import { MotionProvider } from "~/src/providers/motion-provider"

import { getNavigationLabel, getTestMessages, matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { ADMIN_NAVIGATION } from "~/src/modules/_core/constants/admin-navigation"
import { CLI } from "~/src/modules/_core/constants/cli"
import { COURSE_PLATFORMS } from "~/src/modules/_core/constants/course-platforms"
import { LANDING } from "~/src/modules/_core/constants/landing"
import { PRICING } from "~/src/modules/_core/constants/pricing"
import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { renderWithRouter } from "~/src/lib/testing/render/render"

export const withFacts = (message: string): string =>
  createTranslator({ locale: I18N.SUPPORTED_LOCALE.EN_US, messages: { message } }).markup("message", {
    ...REPOSITORY_FACTS,
    ...COURSE_PLATFORMS,
    ...CLI.GENERATION_VALUES,
    ...PRICING.TIER_SUPPORT_VALUES,
    authCost: new Intl.NumberFormat(I18N.DEFAULT_LOCALE, I18N.FORMATS.number.price).format(LANDING.AUTH_COST_PER_USER),
    billing: CLI.BILLING_GENERATION,
    code: (chunks) => chunks,
    command: () => CLI.LINE.INIT.command,
    days: REFUND_TERMS.WITHDRAWAL_DAYS,
    firstRevenue: new Intl.NumberFormat(I18N.DEFAULT_LOCALE, I18N.FORMATS.number.price).format(LANDING.FIRST_REVENUE_MILESTONE),
    sections: new Intl.ListFormat(I18N.DEFAULT_LOCALE).format(
      ADMIN_NAVIGATION.GROUPS.flatMap(({ items }) => items).map((entry) => getNavigationLabel(I18N.DEFAULT_LOCALE)(entry)),
    ),
  })

export const factText = (message: string): string => matchedText(withFacts(message))

export const renderSection = ({ locale = I18N.DEFAULT_LOCALE, ui }: { readonly locale?: I18n["locale"]; readonly ui: ReactElement }) =>
  renderWithRouter({
    ui: (
      <IntlProvider locale={locale} messages={getTestMessages(locale)} timeZone={I18N.DEFAULT_TIMEZONE}>
        <MotionProvider>{ui}</MotionProvider>
      </IntlProvider>
    ),
  })
