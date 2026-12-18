import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import type { AbstractIntlMessages } from "use-intl"

import { type NamespaceEntry, buildMessageTree, toNamespace } from "~/src/integrations/use-intl/i18n.tree"

type MessageTree = Record<string, unknown>

const MESSAGES_DIR = join(import.meta.dirname, "../../../messages")

const isPlainObject = (value: unknown): value is MessageTree => value !== null && typeof value === "object" && !Array.isArray(value)

const isIntlMessages = (value: MessageTree): value is AbstractIntlMessages =>
  Object.values(value).every((entry) => typeof entry === "string" || (isPlainObject(entry) && isIntlMessages(entry)))

const parseMessageFile = (filePath: string): AbstractIntlMessages => {
  const parsed: unknown = JSON.parse(readFileSync(filePath, "utf8"))

  if (!isPlainObject(parsed) || !isIntlMessages(parsed)) {
    throw new Error(`Invalid message file: ${filePath}`)
  }

  return parsed
}

export const loadLocaleMessages = ({
  locale,
  messagesDirectory = MESSAGES_DIR,
}: {
  readonly locale: string
  readonly messagesDirectory?: string
}): AbstractIntlMessages => {
  const localeDir = join(messagesDirectory, locale)
  const entries = readdirSync(localeDir)
    .filter((file) => file.endsWith(".json"))
    .toSorted((left, right) => left.localeCompare(right))
    .map((file): NamespaceEntry => [toNamespace(file), parseMessageFile(join(localeDir, file))])

  return buildMessageTree(entries)
}
