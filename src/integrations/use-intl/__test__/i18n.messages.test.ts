import { readFileSync, readdirSync } from "node:fs"
import { resolve } from "node:path"
import { createTranslator } from "use-intl"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { loadNamespace, loadPageMetadata } from "~/src/integrations/use-intl/i18n.messages"
import { toNamespace } from "~/src/integrations/use-intl/i18n.tree"

import { APP_NAME } from "~/src/presentation/branding"

const MESSAGES_DIRECTORY = resolve("messages")
const STORED_MESSAGES_SCHEMA = zod.record(zod.string(), zod.unknown())
const PAGE_METADATA_SCHEMA = zod.object({ description: zod.string(), title: zod.string() })
const PRICE = "$1"

const readStoredMessages = ({ file, locale }: { readonly file: string; readonly locale: string }) => {
  const stored = readFileSync(resolve(MESSAGES_DIRECTORY, locale, file), "utf8")

  return STORED_MESSAGES_SCHEMA.parse(JSON.parse(stored))
}

describe("message namespace loading", () => {
  it.each(I18N.SUPPORTED_LOCALES)("loads every %s namespace exactly as stored and the page metadata it formats", async (locale) => {
    const files = readdirSync(resolve(MESSAGES_DIRECTORY, locale))
    expect(files).toStrictEqual(readdirSync(resolve(MESSAGES_DIRECTORY, I18N.DEFAULT_LOCALE)))

    const pages = files.map((file) => {
      const stored = readStoredMessages({ file, locale })

      return { metadata: PAGE_METADATA_SCHEMA.safeParse(stored["metadata"]), namespace: toNamespace(file), stored }
    })

    for (const { namespace, stored } of pages) {
      await expect(loadNamespace({ locale, namespace })).resolves.toStrictEqual(stored)
    }

    for (const { messages, namespace } of pages.flatMap((page) =>
      page.metadata.success ? [{ ...page, messages: page.metadata.data }] : [],
    )) {
      const t = createTranslator({ locale, messages })
      await expect(loadPageMetadata({ locale, namespace, values: { price: PRICE } })).resolves.toStrictEqual({
        description: t("description", { appName: APP_NAME, price: PRICE }),
        title: t("title", { appName: APP_NAME, price: PRICE }),
      })
    }

    for (const { namespace } of pages.filter((page) => !page.metadata.success)) {
      await expect(loadPageMetadata({ locale, namespace, values: { price: PRICE } })).rejects.toThrow(
        `messages/${locale}/${namespace}.json has no page metadata`,
      )
    }
  })

  it("names the missing file when page metadata is requested for an undeclared namespace", async () => {
    await expect(loadPageMetadata({ locale: "pl-PL", namespace: "pages.missing" })).rejects.toThrow(
      "No messages/pl-PL/pages.missing.json — every declared namespace needs a file per supported locale.",
    )
  })
})
