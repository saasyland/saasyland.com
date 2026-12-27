import compile from "@eloqnt/icu-minify/compile"
import { QueryClient } from "@tanstack/react-query"
import { readFileSync, readdirSync } from "node:fs"
import { resolve } from "node:path"
import { type Messages, createTranslator } from "use-intl"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { combineMessages, loadNamespace, loadPageMetadata, messagesQueryOptions } from "~/src/integrations/use-intl/i18n.messages"
import { toNamespace } from "~/src/integrations/use-intl/i18n.tree"
import { compileMessageFile } from "~/src/integrations/use-intl/i18n.vite"

import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { present } from "~/src/lib/testing/lib/present"

import { APP_NAME } from "~/src/presentation/branding"

const MESSAGES_DIRECTORY = resolve("messages")
const STORED_MESSAGES_SCHEMA = zod.record(zod.string(), zod.unknown())
const PAGE_METADATA_SCHEMA = zod.object({ description: zod.string(), title: zod.string() })
const CHANGELOG_PAGE = { page: 2, pages: 3 } as const
const METADATA_VALUES = { ...CHANGELOG_PAGE, coverageThreshold: REPOSITORY_FACTS.coverageThreshold, languages: REPOSITORY_FACTS.languages }

const readStoredMessages = ({ file, locale }: { readonly file: string; readonly locale: string }) => {
  const stored = readFileSync(resolve(MESSAGES_DIRECTORY, locale, file), "utf8")

  return {
    compiled: STORED_MESSAGES_SCHEMA.parse(JSON.parse(compileMessageFile({ code: stored }))),
    source: STORED_MESSAGES_SCHEMA.parse(JSON.parse(stored)),
  }
}

describe("message namespace loading", () => {
  it.each(I18N.SUPPORTED_LOCALES)(
    "loads every %s namespace exactly as the build compiles it and the page metadata it formats",
    async (locale) => {
      const files = readdirSync(resolve(MESSAGES_DIRECTORY, locale))

      expect(files).toStrictEqual(readdirSync(resolve(MESSAGES_DIRECTORY, I18N.DEFAULT_LOCALE)))

      const pages = files.map((file) => {
        const stored = readStoredMessages({ file, locale })

        return {
          metadata: PAGE_METADATA_SCHEMA.safeParse(stored.source["metadata"]),
          namespace: toNamespace(file),
          stored: stored.compiled,
        }
      })

      for (const { namespace, stored } of pages) {
        await expect(loadNamespace({ locale, namespace })).resolves.toStrictEqual(stored)
      }

      for (const { metadata, namespace } of pages.filter((page) => page.metadata.success)) {
        const { description, title } = present(metadata.data)
        const t = createTranslator<Messages>({ locale, messages: { description: compile(description), title: compile(title) } })

        await expect(loadPageMetadata({ locale, namespace, values: METADATA_VALUES })).resolves.toStrictEqual({
          description: t("description", { appName: APP_NAME, ...METADATA_VALUES }),
          title: t("title", { appName: APP_NAME, ...METADATA_VALUES }),
        })
      }

      for (const { namespace } of pages.filter((page) => !page.metadata.success)) {
        await expect(loadPageMetadata({ locale, namespace, values: METADATA_VALUES })).rejects.toThrow(
          `messages/${locale}/${namespace}.json has no page metadata`,
        )
      }
    },
  )

  it("reads page metadata from the messages the query client already holds", async () => {
    const queryClient = new QueryClient()
    const { queryKey } = messagesQueryOptions({ locale: "en-US", namespace: "pages.cached" })
    queryClient.setQueryData(queryKey, { metadata: { description: "Held", title: "Already here" } })

    await expect(loadPageMetadata({ locale: "en-US", namespace: "pages.cached", queryClient })).resolves.toStrictEqual({
      description: "Held",
      title: "Already here",
    })
  })

  it("names the missing file when page metadata is requested for an undeclared namespace", async () => {
    await expect(loadPageMetadata({ locale: "pl-PL", namespace: "pages.missing" })).rejects.toThrow(
      "No messages/pl-PL/pages.missing.json — every declared namespace needs a file per supported locale.",
    )
  })
})

describe("combineMessages", () => {
  it("nests the namespaces of the loaded message queries into one tree", () => {
    const results = [{ data: ["common", { title: "Title" }] as const }, { data: ["components.shadcn.dialog", { close: "Close" }] as const }]

    expect(combineMessages(results)).toStrictEqual({ common: { title: "Title" }, components: { shadcn: { dialog: { close: "Close" } } } })
  })
})
