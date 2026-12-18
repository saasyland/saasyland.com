import { describe, expect, it } from "vite-plus/test"

import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"
import { loadLocaleMessages } from "~/src/platform/translations/i18n-messages"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

const LOCALE = I18N.DEFAULT_LOCALE

describe("loadLocaleMessages", () => {
  it("builds one message tree from a locale's message files, a dotted file name nesting its namespace", () => {
    const directory = createContentDirectory({
      [`${LOCALE}/common.json`]: JSON.stringify({ save: "Save" }),
      [`${LOCALE}/notes.txt`]: "skipped",
      [`${LOCALE}/pages.landing.json`]: JSON.stringify({ hero: { title: "Ship it." } }),
    })

    expect(loadLocaleMessages({ locale: LOCALE, messagesDirectory: directory })).toStrictEqual({
      common: { save: "Save" },
      pages: { landing: { hero: { title: "Ship it." } } },
    })
  })

  it.each([
    ["a list", JSON.stringify(["Save"])],
    ["a number", JSON.stringify({ count: 1 })],
    ["a nested list", JSON.stringify({ steps: { first: ["Save"] } })],
  ])("refuses a message file that holds %s instead of messages", (_shape, source) => {
    const directory = createContentDirectory({ [`${LOCALE}/common.json`]: source })

    expect(() => loadLocaleMessages({ locale: LOCALE, messagesDirectory: directory })).toThrow(
      `Invalid message file: ${directory}/${LOCALE}/common.json`,
    )
  })

  it("reads the repository's messages by default", () => {
    expect(Object.keys(loadLocaleMessages({ locale: LOCALE })).length).toBeGreaterThan(0)
  })
})
