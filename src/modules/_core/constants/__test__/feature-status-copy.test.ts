import compile from "@eloqnt/icu-minify/compile"
import { type Messages, createTranslator } from "use-intl"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { STATUS_VARIANTS, optionNames, readMessages, selectsOn } from "~/src/modules/_core/constants/__test__/fixtures/status-messages"
import { CLI } from "~/src/modules/_core/constants/cli"
import { COURSE_PLATFORMS } from "~/src/modules/_core/constants/course-platforms"
import { FEATURE } from "~/src/modules/_core/constants/feature"
import { PRICING } from "~/src/modules/_core/constants/pricing"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import type { Feature } from "~/src/modules/_core/types/feature"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

import { APP_DOMAIN } from "~/src/presentation/branding"

const MESSAGE_KEY = "message"

const FEATURES = [
  {
    argument: "sending",
    messages: [
      "components.custom.footer.json:buildLog.body",
      "emails.newsletter-confirmation-email.json:body",
      "pages.courses.json:catalogue.empty.body",
      "pages.newsletter.confirm.json:confirmed.body",
      "pages.newsletter.confirm.json:prompt.body",
    ],
  },
  { argument: "teamSeatsAccess", messages: ["pages.landing.json:faq.items.q7.answer"] },
] as const

const MESSAGE_VALUES = {
  ...REPOSITORY_FACTS,
  ...CLI.GENERATION_VALUES,
  ...COURSE_PLATFORMS,
  ...PRICING.TIER_SUPPORT_VALUES,
  appDomain: APP_DOMAIN,
  hours: NEWSLETTER_SUBSCRIBER.CONFIRMATION_WINDOW_IN_HOURS,
}

const render = ({
  argument,
  locale,
  status,
  value,
}: {
  readonly argument: string
  readonly locale: I18n["locale"]
  readonly status: Feature["status"]
  readonly value: string
}): string =>
  createTranslator<Messages>({ locale, messages: { [MESSAGE_KEY]: compile(value) } })(MESSAGE_KEY, {
    ...MESSAGE_VALUES,
    ...Object.fromEntries([[argument, status]]),
  })

describe.each(FEATURES)("the copy that depends on $argument", ({ argument, messages }) => {
  it("is the same list of messages in every locale, each with an available variant and an arriving one", () => {
    for (const locale of I18N.SUPPORTED_LOCALES) {
      const selected = readMessages(locale).filter(({ nodes }) => selectsOn({ names: [argument], nodes }).length > 0)

      expect(selected.map(({ id }) => id).toSorted(codeUnitOrder), locale).toStrictEqual([...messages])

      for (const { id, nodes } of selected) {
        for (const select of selectsOn({ names: [argument], nodes })) {
          expect(optionNames(select), `${locale} ${id}`).toStrictEqual(STATUS_VARIANTS)
        }
      }
    }
  })

  it("renders both variants in every locale without a placeholder left over", () => {
    for (const locale of I18N.SUPPORTED_LOCALES) {
      for (const { id, value } of readMessages(locale).filter(({ nodes }) => selectsOn({ names: [argument], nodes }).length > 0)) {
        const available = render({ argument, locale, status: FEATURE.STATUS.AVAILABLE, value })
        const arriving = render({ argument, locale, status: FEATURE.STATUS.ARRIVING, value })

        expect(available, `${locale} ${id}`).not.toBe(arriving)
        expect(`${available}${arriving}`, `${locale} ${id}`).not.toMatch(/[{}]/u)
      }
    }
  })
})
