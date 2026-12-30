import { QueryClient } from "@tanstack/react-query"
import { readFileSync, readdirSync } from "node:fs"
import { basename, resolve } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import {
  cachedTranslator,
  combineMessages,
  loadNamespace,
  loadTranslator,
  messagesQuery,
  pageNamespaces,
  preloadNamespaces,
} from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"
import { compileMessageFile } from "~/src/integrations/use-intl/i18n.vite"

import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import enResetMessages from "~/messages/en-US/emails.reset-password-email.json"
import enAccessMessages from "~/messages/en-US/errors.not-found.json"
import plAccessMessages from "~/messages/pl-PL/errors.not-found.json"

const MESSAGES_DIRECTORY = resolve("messages")

describe.each(I18N.SUPPORTED_LOCALES)("the messages in %s", (locale) => {
  const files = readdirSync(resolve(MESSAGES_DIRECTORY, locale))
  const read = (file: string): string => readFileSync(resolve(MESSAGES_DIRECTORY, locale, file), "utf8")

  it("load as the build compiles them", async () => {
    const namespaces = files.map((file) => basename(file, I18N.MESSAGES.FILE_EXTENSION))
    const loaded = await Promise.all(namespaces.map((namespace) => loadNamespace({ locale, namespace })))

    expect(loaded).toStrictEqual(files.map((file) => testingZodSchemas.jsonText.parse(compileMessageFile({ code: read(file) }))))
  })

  it("say the subject of an email in their own words", async () => {
    const t = await loadTranslator({ locale, namespace: NAMESPACES.EMAILS.RESET_PASSWORD_EMAIL })

    expect(t("subject") === enResetMessages.subject).toBe(locale === I18N.DEFAULT_LOCALE)
  })

  it("have the files of the English ones", () => {
    expect(files).toStrictEqual(readdirSync(resolve(MESSAGES_DIRECTORY, I18N.DEFAULT_LOCALE)))
  })
})

describe("the messages of a namespace", () => {
  it("names the file of a namespace that does not exist", async () => {
    await expect(loadNamespace({ locale: I18N.SUPPORTED_LOCALE.PL_PL, namespace: "pages.missing" })).rejects.toThrow(
      "messages/pl-PL/pages.missing.json does not exist.",
    )
  })

  it("translates a namespace in the language it is asked for", async () => {
    const t = await loadTranslator({ locale: I18N.SUPPORTED_LOCALE.PL_PL, namespace: NAMESPACES.ERRORS.NOT_FOUND })

    expect(t("metadata.title")).toBe(plAccessMessages.metadata.title)
  })

  it("translates from the messages the query client holds, without loading them again", async () => {
    const queryClient = new QueryClient()
    const page = { locale: I18N.SUPPORTED_LOCALE.EN_US, namespace: "pages.held" }
    queryClient.setQueryData(messagesQuery(page).queryKey, { title: "Held" })

    const t = await cachedTranslator({ ...page, queryClient })

    expect(t("title")).toBe("Held")
  })

  it("keeps the messages of each language apart in the query cache", async () => {
    const queryClient = new QueryClient()
    const namespaces = [NAMESPACES.ERRORS.NOT_FOUND]

    await preloadNamespaces({ locale: I18N.SUPPORTED_LOCALE.EN_US, namespaces, queryClient })
    await preloadNamespaces({ locale: I18N.SUPPORTED_LOCALE.PL_PL, namespaces, queryClient })

    const english = messagesQuery({ locale: I18N.SUPPORTED_LOCALE.EN_US, namespace: NAMESPACES.ERRORS.NOT_FOUND })
    const polish = messagesQuery({ locale: I18N.SUPPORTED_LOCALE.PL_PL, namespace: NAMESPACES.ERRORS.NOT_FOUND })

    expect(queryClient.getQueryData(english.queryKey)).toHaveProperty("metadata.title", enAccessMessages.metadata.title)
    expect(queryClient.getQueryData(polish.queryKey)).toHaveProperty("metadata.title", plAccessMessages.metadata.title)
  })

  it("names the texts of every matched page once, after those every page shows", () => {
    expect(
      pageNamespaces([
        {},
        { staticData: { namespace: NAMESPACES.PAGES.BLOG, sharedNamespaces: [NAMESPACES.FUMADOCS] } },
        { staticData: { sharedNamespaces: [NAMESPACES.FUMADOCS, NAMESPACES.COMMON] } },
      ]),
    ).toStrictEqual([...I18N.ROOT_NAMESPACES, NAMESPACES.PAGES.BLOG, NAMESPACES.FUMADOCS])
  })
})

describe(combineMessages, () => {
  const page = { messages: { title: "Console", users: { title: "Users" } }, namespace: "pages.console" }
  const facts = { messages: { lead: "Measured" }, namespace: "pages.console.users.facts" }

  it("nests each file under the keys of its namespace", () => {
    expect(
      combineMessages({
        files: [
          { messages: { title: "Title" }, namespace: NAMESPACES.COMMON },
          { messages: { close: "Close" }, namespace: NAMESPACES.COMPONENTS.SHADCN.DIALOG },
        ],
      }),
    ).toStrictEqual({ common: { title: "Title" }, components: { shadcn: { dialog: { close: "Close" } } } })
  })

  it("joins a namespace with the one it is nested in, whichever comes first", () => {
    const combined = { pages: { console: { title: "Console", users: { facts: { lead: "Measured" }, title: "Users" } } } }

    expect(combineMessages({ files: [page, facts] })).toStrictEqual(combined)
    expect(combineMessages({ files: [facts, page] })).toStrictEqual(combined)
    expect(page.messages).toStrictEqual({ title: "Console", users: { title: "Users" } })
  })

  it("lays files over the messages it starts from and leaves those as they were", () => {
    const base = { common: { save: "Save" }, pages: { landing: { hero: { lead: "Kept", title: "Old" } } } }

    expect(combineMessages({ base, files: [{ messages: { title: "New" }, namespace: "pages.landing.hero" }] })).toStrictEqual({
      common: { save: "Save" },
      pages: { landing: { hero: { lead: "Kept", title: "New" } } },
    })
    expect(base.pages.landing.hero.title).toBe("Old")
  })
})
