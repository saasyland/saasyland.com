import { readdirSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { MESSAGE_LOADERS } from "~/src/integrations/use-intl/i18n.loaders"
import { i18nVitePlugins, localeMessagesModule, workerMessageLoaders } from "~/src/integrations/use-intl/i18n.vite"

import { codeUnitOrder } from "~/src/lib/sort-order"

const LOADERS_MODULE = resolve(import.meta.dirname, "../i18n.loaders.ts")
const MESSAGES_DIRECTORY = resolve(import.meta.dirname, "../../../../messages")

const isFunction = (value: unknown): boolean => typeof value === "function"

const handlerSchema = zod.custom<(id: string) => string>(isFunction)

const patternSchema = zod.instanceof(RegExp)

const loadFilterSchema = zod.object({ id: zod.array(patternSchema) })

const resolveFilterSchema = zod.object({ id: patternSchema })

const pluginSchema = zod.object({
  apply: zod.literal("build"),
  applyToEnvironment: zod.custom<(environment: { readonly name: string }) => boolean>(isFunction),
  enforce: zod.literal("pre"),
  load: zod.object({ filter: loadFilterSchema, handler: handlerSchema }),
  name: zod.literal("saasyland:worker-locale-messages"),
  resolveId: zod.object({ filter: resolveFilterSchema, handler: handlerSchema }),
})

const pluginsSchema = zod.tuple([pluginSchema])

const LOADER_KEY = /^"(?<key>[^"]+)": \(\) => import\(/gmu

const loaderKeys = (code: string): string[] => [...code.matchAll(LOADER_KEY)].map(({ groups }) => groups?.["key"] ?? "")

const [plugin] = pluginsSchema.parse(await i18nVitePlugins())

describe("the Worker's locale messages", () => {
  it("runs in the Worker's builds only", () => {
    expect(plugin.applyToEnvironment({ name: "ssr" })).toBe(true)
    expect(plugin.applyToEnvironment({ name: "client" })).toBe(false)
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
