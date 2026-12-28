import { readdirSync } from "node:fs"
import { basename, join, relative, resolve } from "node:path"
import type { Plugin } from "vite-plus"
import { exactRegex, prefixRegex } from "vite/rolldown/pluginutils"

import { codeUnitOrder } from "../../lib/collections/sort-order.ts"
import { toScriptJson } from "../../lib/encoding/script-json.ts"
import { APP_SLUG } from "../../presentation/branding/index.ts"
import { I18N } from "./i18n.constants.ts"
import { i18nZodSchemas } from "./i18n.zod.ts"

const MESSAGES_DIRECTORY = resolve(import.meta.dirname, "../../../messages")
const MESSAGE_LOADERS_MODULE = resolve(import.meta.dirname, "i18n.loaders.ts")

const MESSAGE_FILE = new RegExp(String.raw`^${RegExp.escape(MESSAGES_DIRECTORY)}/[^/]+/[^/]+\.json$`, "u")

const localeDirectories = (): string[] =>
  readdirSync(MESSAGES_DIRECTORY, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => name)
    .toSorted(codeUnitOrder)

const namespaceOf = (file: string): string => basename(file, I18N.MESSAGES.FILE_EXTENSION)

const messageFiles = (locale: string): string[] =>
  readdirSync(join(MESSAGES_DIRECTORY, locale))
    .filter((file) => file.endsWith(I18N.MESSAGES.FILE_EXTENSION))
    .toSorted(codeUnitOrder)

export const localeMessagesModule = (locale: string): string => {
  const files = messageFiles(locale)
  const imports = files.map((file, index) => `import messages${index} from ${toScriptJson(join(MESSAGES_DIRECTORY, locale, file))}`)
  const entries = files.map((file, index) => `${toScriptJson(namespaceOf(file))}: messages${index}`)

  return [...imports, `export default { ${entries.join(", ")} }`].join("\n")
}

const localeLoaders = (locale: string): string[] => {
  const localeModule = toScriptJson(I18N.MESSAGES.LOCALE_MODULE + locale)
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
  applyToEnvironment: ({ config }) => config.consumer === "server",
  enforce: "pre",
  load: {
    filter: { id: [exactRegex(MESSAGE_LOADERS_MODULE), prefixRegex(I18N.MESSAGES.RESOLVED_LOCALE_MODULE)] },

    handler: (id) => {
      if (id === MESSAGE_LOADERS_MODULE) {
        return workerMessageLoaders()
      }

      return localeMessagesModule(id.slice(I18N.MESSAGES.RESOLVED_LOCALE_MODULE.length))
    },
  },
  name: `${APP_SLUG}:worker-locale-messages`,
  resolveId: {
    filter: { id: prefixRegex(I18N.MESSAGES.LOCALE_MODULE) },
    handler: (id) => `\0${id}`,
  },
})

export const compileMessageFile = ({ code }: { code: string }): string =>
  JSON.stringify(i18nZodSchemas.compiledMessages.parse(JSON.parse(code)))

export const precompiledMessages = (): Plugin => ({
  config: () => ({
    resolve: { alias: [{ find: /^use-intl\/format-message$/u, replacement: "use-intl/format-message/format-only" }] },
  }),

  enforce: "pre",
  name: `${APP_SLUG}:precompiled-messages`,
  transform: {
    filter: { id: MESSAGE_FILE },
    handler: (code) => compileMessageFile({ code }),
  },
})

export const i18nVitePlugins = () => [workerLocaleMessages(), precompiledMessages()]
