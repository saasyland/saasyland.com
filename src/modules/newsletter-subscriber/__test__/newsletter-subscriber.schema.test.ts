import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"

describe("newsletter subscriber schema", () => {
  it("stores its statuses, sources and languages with these values", () => {
    expect(newsletterSubscriber.status.enumValues).toStrictEqual(["subscribed", "unsubscribed", "pending"])
    expect(newsletterSubscriber.source.enumValues).toStrictEqual(["footer", "blog", "app"])
    expect(newsletterSubscriber.locale.enumValues).toStrictEqual([
      I18N.SUPPORTED_LOCALE.EN_US,
      I18N.SUPPORTED_LOCALE.DE_DE,
      I18N.SUPPORTED_LOCALE.ES_ES,
      I18N.SUPPORTED_LOCALE.FR_FR,
      I18N.SUPPORTED_LOCALE.IT_IT,
      I18N.SUPPORTED_LOCALE.JA_JP,
      I18N.SUPPORTED_LOCALE.PL_PL,
      I18N.SUPPORTED_LOCALE.PT_BR,
      I18N.SUPPORTED_LOCALE.UK_UA,
    ])
  })
})
