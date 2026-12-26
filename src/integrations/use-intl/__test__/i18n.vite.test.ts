import compile from "@eloqnt/icu-minify/compile"
import { readdirSync } from "node:fs"
import { resolve } from "node:path"
import { type Messages, createTranslator } from "use-intl"
import { build } from "vite-plus"
import { describe, expect, it } from "vite-plus/test"
import { exactRegex } from "vite/rolldown/pluginutils"
import * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { MESSAGE_LOADERS } from "~/src/integrations/use-intl/i18n.loaders"
import {
  compileMessageFile,
  i18nVitePlugins,
  localeMessagesModule,
  precompiledMessages,
  workerMessageLoaders,
} from "~/src/integrations/use-intl/i18n.vite"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

const LOADERS_MODULE = resolve(import.meta.dirname, "../i18n.loaders.ts")
const MESSAGES_DIRECTORY = resolve(import.meta.dirname, "../../../../messages")

const isFunction = (value: unknown): boolean => typeof value === "function"

const handlerSchema = zod.custom<(id: string) => string>(isFunction)

const patternSchema = zod.instanceof(RegExp)

const loadFilterSchema = zod.object({ id: zod.array(patternSchema) })

const resolveFilterSchema = zod.object({ id: patternSchema })

const pluginSchema = zod.object({
  apply: zod.literal("build"),
  applyToEnvironment: zod.custom<(environment: { readonly config: { readonly consumer: string } }) => boolean>(isFunction),
  enforce: zod.literal("pre"),
  load: zod.object({ filter: loadFilterSchema, handler: handlerSchema }),
  name: zod.literal("saasyland:worker-locale-messages"),
  resolveId: zod.object({ filter: resolveFilterSchema, handler: handlerSchema }),
})

const aliasSchema = zod.object({ find: patternSchema, replacement: zod.string() })

const aliasConfigSchema = zod.object({ resolve: zod.object({ alias: zod.tuple([aliasSchema]) }) })

const precompiledMessagesSchema = zod.object({
  config: zod.custom<() => unknown>(isFunction),
  enforce: zod.literal("pre"),
  name: zod.literal("saasyland:precompiled-messages"),
  transform: zod.object({ filter: resolveFilterSchema, handler: zod.custom<(code: string, id: string) => string>(isFunction) }),
})

const pluginsSchema = zod.tuple([pluginSchema, precompiledMessagesSchema])

const LOADER_KEY = /^"(?<key>[^"]+)": \(\) => import\(/gmu

const loaderKeys = (code: string): string[] => [...code.matchAll(LOADER_KEY)].map(({ groups }) => groups?.["key"] ?? "")

const [plugin, precompiled] = pluginsSchema.parse(i18nVitePlugins())

const MESSAGE_FILE = resolve(MESSAGES_DIRECTORY, "en-US/common.json")

const PLURAL_MESSAGE = "{count, plural, one {# file} other {# files}}"

const PLAIN_MESSAGE = "Plain text"

describe("the Worker's locale messages", () => {
  it("runs in the Worker's builds only", () => {
    expect(plugin.applyToEnvironment({ config: { consumer: "server" } })).toBe(true)
    expect(plugin.applyToEnvironment({ config: { consumer: "client" } })).toBe(false)
  })

  it("keeps a loader for every file that the browser's message loaders import, under the same key", () => {
    expect(loaderKeys(workerMessageLoaders()).toSorted(codeUnitOrder)).toStrictEqual(Object.keys(MESSAGE_LOADERS).toSorted(codeUnitOrder))
  })

  it("loads each namespace from the module of its locale", () => {
    expect(workerMessageLoaders()).toContain(
      '"../../../messages/de-DE/common.json": () => import("virtual:locale-messages/de-DE").then((messages) => messages.default["common"])',
    )
  })

  it.each(I18N.SUPPORTED_LOCALES)("imports every message file of %s into the module of the locale", (locale) => {
    const files = readdirSync(resolve(MESSAGES_DIRECTORY, locale)).filter((file) => file.endsWith(".json"))
    const code = localeMessagesModule(locale)

    expect(code.match(/^import messages\d+ from /gmu)).toHaveLength(files.length)
    expect(code).toContain(`import messages0 from ${JSON.stringify(resolve(MESSAGES_DIRECTORY, locale, "auth.errors.json"))}`)
    expect(code).toMatch(/^export default \{ "auth\.errors": messages0, /mu)
  })

  it("replaces i18n.loaders.ts and serves the module of a locale", () => {
    expect(plugin.load.filter.id.map((pattern) => pattern.test(LOADERS_MODULE))).toStrictEqual([true, false])
    expect(plugin.load.handler(LOADERS_MODULE)).toBe(workerMessageLoaders())
    expect(plugin.resolveId.handler("virtual:locale-messages/pl-PL")).toBe("\0virtual:locale-messages/pl-PL")
    expect(plugin.load.handler("\0virtual:locale-messages/pl-PL")).toBe(localeMessagesModule("pl-PL"))
  })
})

describe("the precompiled messages", () => {
  it("points use-intl's formatter at its format-only build", () => {
    const {
      resolve: {
        alias: [alias],
      },
    } = aliasConfigSchema.parse(precompiled.config())

    expect(alias.find.test("use-intl/format-message")).toBe(true)
    expect(alias.find.test("use-intl/format-message/format-only")).toBe(false)
    expect(alias.replacement).toBe("use-intl/format-message/format-only")
  })

  it("compiles the message files of every locale and nothing else", () => {
    expect(precompiled.transform.filter.id.test(MESSAGE_FILE)).toBe(true)
    expect(precompiled.transform.filter.id.test(`${MESSAGE_FILE}?raw`)).toBe(false)
    expect(precompiled.transform.filter.id.test(resolve(MESSAGES_DIRECTORY, "en-US/nested/common.json"))).toBe(false)
    expect(precompiled.transform.filter.id.test(resolve(MESSAGES_DIRECTORY, "../package.json"))).toBe(false)
  })

  it("compiles every message and keeps plain text as it is", () => {
    const code = JSON.stringify({ group: { count: PLURAL_MESSAGE }, plain: PLAIN_MESSAGE })

    expect(precompiled.transform.handler(code, MESSAGE_FILE)).toBe(
      JSON.stringify({ group: { count: compile(PLURAL_MESSAGE) }, plain: PLAIN_MESSAGE }),
    )
  })

  it("compiles a message into one that formats as the source reads", () => {
    const compiled = compileMessageFile({ code: JSON.stringify({ count: PLURAL_MESSAGE }) })
    const messages = zod.record(zod.string(), zod.unknown()).parse(JSON.parse(compiled))
    const t = createTranslator<Messages>({ locale: I18N.DEFAULT_LOCALE, messages })

    expect(t("count", { count: 1 })).toBe("1 file")
    expect(t("count", { count: 3 })).toBe("3 files")
  })

  it.each([
    ["a number", 1],
    ["a list", ["text"]],
    ["null", null],
  ])("fails the build on %s where a message belongs, naming the file and the key", async (_kind, value) => {
    const source = JSON.stringify({ group: { key: value } })
    const messageFile = {
      load: { filter: { id: exactRegex(MESSAGE_FILE) }, handler: () => source },
      name: "message-file",
      resolveId: { filter: { id: exactRegex(MESSAGE_FILE) }, handler: (id: string) => id },
    }

    await expect(
      build({
        build: { rolldownOptions: { input: MESSAGE_FILE }, write: false },
        configFile: false,
        logLevel: "silent",
        plugins: [messageFile, precompiledMessages()],
      }),
    ).rejects.toThrow(new RegExp(`${RegExp.escape(MESSAGE_FILE)}[\\s\\S]*"path": \\[\\s*"key"\\s*\\]`, "u"))
  })
})
