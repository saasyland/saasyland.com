import compile from "@eloqnt/icu-minify/compile"
import { readdirSync } from "node:fs"
import { basename, join, relative, resolve } from "node:path"
import type { Plugin } from "vite-plus"
import { exactRegex, prefixRegex } from "vite/rolldown/pluginutils"
import * as zod from "zod"

import { toScriptJson } from "../../lib/script-json.ts"
import { codeUnitOrder } from "../../lib/sort-order.ts"

const WORKER_ENVIRONMENT = "ssr"
const MESSAGE_FILE_EXTENSION = ".json"
const MESSAGES_DIRECTORY = resolve(import.meta.dirname, "../../../messages")
const MESSAGE_LOADERS_MODULE = resolve(import.meta.dirname, "i18n.loaders.ts")
const LOCALE_MESSAGES = "virtual:locale-messages/"
const RESOLVED_LOCALE_MESSAGES = `\0${LOCALE_MESSAGES}`
const MESSAGE_FILE = new RegExp(String.raw`^${RegExp.escape(MESSAGES_DIRECTORY)}/[^/]+/[^/]+\.json$`, "u")

const localeDirectories = (): string[] =>
  readdirSync(MESSAGES_DIRECTORY, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => name)
    .toSorted(codeUnitOrder)

const namespaceOf = (file: string): string => basename(file, MESSAGE_FILE_EXTENSION)

const messageFiles = (locale: string): string[] =>
  readdirSync(join(MESSAGES_DIRECTORY, locale))
    .filter((file) => file.endsWith(MESSAGE_FILE_EXTENSION))
    .toSorted(codeUnitOrder)

export const localeMessagesModule = (locale: string): string => {
  const files = messageFiles(locale)
  const imports = files.map((file, index) => `import messages${String(index)} from ${toScriptJson(join(MESSAGES_DIRECTORY, locale, file))}`)
  const entries = files.map((file, index) => `${toScriptJson(namespaceOf(file))}: messages${String(index)}`)

  return [...imports, `export default { ${entries.join(", ")} }`].join("\n")
}

const localeLoaders = (locale: string): string[] => {
  const localeModule = toScriptJson(LOCALE_MESSAGES + locale)
  const directory = join(relative(import.meta.dirname, MESSAGES_DIRECTORY), locale)

  return messageFiles(locale).map((file) => {
    const key = toScriptJson(join(directory, file))
    const namespace = toScriptJson(namespaceOf(file))

    return `${key}: () => import(${localeModule}).then((messages) => messages.default[${namespace}])`
  })
}

export const workerMessageLoaders = (): string => {
  const loaders = localeDirectories().flatMap((locale) => localeLoaders(locale))

  return `export const MESSAGE_LOADERS = {\n${loaders.join(",\n")}\n}`
}

export const workerLocaleMessages = (): Plugin => ({
  apply: "build",
  applyToEnvironment: ({ name }) => name === WORKER_ENVIRONMENT,
  enforce: "pre",
  load: {
    filter: { id: [exactRegex(MESSAGE_LOADERS_MODULE), prefixRegex(RESOLVED_LOCALE_MESSAGES)] },

    handler: (id) => {
      if (id === MESSAGE_LOADERS_MODULE) {
        return workerMessageLoaders()
      }

      return localeMessagesModule(id.slice(RESOLVED_LOCALE_MESSAGES.length))
    },
  },
  name: "saasyland:worker-locale-messages",
  resolveId: {
    filter: { id: prefixRegex(LOCALE_MESSAGES) },
    handler: (id) => `\0${id}`,
  },
})

const compiledMessagesSchema: zod.ZodType = zod.record(
  zod.string(),
  zod.union([zod.string().transform((message) => compile(message)), zod.lazy(() => compiledMessagesSchema)]),
)

export const compileMessageFile = ({ code }: { code: string }): string => JSON.stringify(compiledMessagesSchema.parse(JSON.parse(code)))

export const precompiledMessages = (): Plugin => ({
  config: () => ({
    resolve: { alias: [{ find: /^use-intl\/format-message$/u, replacement: "use-intl/format-message/format-only" }] },
  }),

  enforce: "pre",
  name: "saasyland:precompiled-messages",
  transform: {
    filter: { id: MESSAGE_FILE },
    handler: (code) => compileMessageFile({ code }),
  },
})

export const i18nVitePlugins = () => Promise.resolve([workerLocaleMessages(), precompiledMessages()])
