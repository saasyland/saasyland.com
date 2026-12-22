import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import type { AbstractIntlMessages } from "use-intl"
import * as zod from "zod"

import { type NamespaceEntry, buildMessageTree, toNamespace } from "~/src/integrations/use-intl/i18n.tree"

const MESSAGES_DIR = join(import.meta.dirname, "../../../messages")

const messagesSchema: zod.ZodType<AbstractIntlMessages> = zod.record(
  zod.string(),
  zod.union([zod.string(), zod.lazy(() => messagesSchema)]),
)

const parseMessageFile = (filePath: string): AbstractIntlMessages =>
  messagesSchema.parse(JSON.parse(readFileSync(filePath, "utf8")), { error: () => `Invalid message file: ${filePath}` })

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
