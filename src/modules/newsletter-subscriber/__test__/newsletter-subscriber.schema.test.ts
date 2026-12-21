import { describe, expect, it } from "vite-plus/test"

import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"

describe("newsletter subscriber schema", () => {
  it("stores its statuses, sources and languages with these values", () => {
    expect(newsletterSubscriber.status.enumValues).toStrictEqual(["subscribed", "unsubscribed", "pending"])
    expect(newsletterSubscriber.source.enumValues).toStrictEqual(["footer", "blog", "app"])
    expect(newsletterSubscriber.locale.enumValues).toStrictEqual([
      "en-US",
      "de-DE",
      "es-ES",
      "fr-FR",
      "it-IT",
      "ja-JP",
      "pl-PL",
      "pt-BR",
      "uk-UA",
    ])
  })
})
