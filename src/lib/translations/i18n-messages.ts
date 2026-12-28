import { readFileSync, readdirSync } from "node:fs"
import { basename, join } from "node:path"
import type { AbstractIntlMessages } from "use-intl"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { combineMessages } from "~/src/integrations/use-intl/i18n.messages"

import { translationsZodSchemas } from "~/src/modules/_core/zod/translations"

const MESSAGES_DIR = join(import.meta.dirname, "../../../messages")

const parseMessageFile = (filePath: string): AbstractIntlMessages =>
  translationsZodSchemas.messages.parse(JSON.parse(readFileSync(filePath, "utf8")), { error: () => `Invalid message file: ${filePath}` })

export const loadLocaleMessages = ({
  locale,
  messagesDirectory = MESSAGES_DIR,
}: {
  readonly locale: string
  readonly messagesDirectory?: string
}): AbstractIntlMessages => {
  const localeDir = join(messagesDirectory, locale)
  const files = readdirSync(localeDir)
    .filter((file) => file.endsWith(I18N.MESSAGES.FILE_EXTENSION))
    .toSorted((left, right) => left.localeCompare(right))
    .map((file) => ({ messages: parseMessageFile(join(localeDir, file)), namespace: basename(file, I18N.MESSAGES.FILE_EXTENSION) }))

  return combineMessages({ files })
}
