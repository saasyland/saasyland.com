import type { AbstractIntlMessages } from "use-intl"
import * as zod from "zod"

import { NAMESPACE_SEPARATOR } from "~/src/integrations/use-intl/i18n.constants"

type MessageTree = Record<string, AbstractIntlMessages>

export type NamespaceEntry = readonly [namespace: string, messages: AbstractIntlMessages]

export const toNamespace = (path: string): string => path.replaceAll(/^.*\/|\.json$/gu, "")

const messageTreeSchema = zod.record(zod.string(), zod.unknown())

const isMessageTree = (value?: AbstractIntlMessages | string): value is MessageTree => messageTreeSchema.safeParse(value).success

const mergeMessages = ({
  existing,
  messages,
}: {
  readonly existing: AbstractIntlMessages
  readonly messages: AbstractIntlMessages
}): AbstractIntlMessages => {
  const merged: AbstractIntlMessages = { ...existing }

  for (const [key, value] of Object.entries(messages)) {
    const current = merged[key]

    merged[key] = isMessageTree(current) && isMessageTree(value) ? mergeMessages({ existing: current, messages: value }) : value
  }

  return merged
}

const insertNamespace = ({
  messages,
  namespace,
  tree,
}: {
  readonly messages: AbstractIntlMessages
  readonly namespace: string
  readonly tree: AbstractIntlMessages
}): void => {
  const separator = namespace.lastIndexOf(NAMESPACE_SEPARATOR)
  const leaf = namespace.slice(separator + NAMESPACE_SEPARATOR.length)
  const parents = namespace.slice(0, Math.max(separator, 0)).split(NAMESPACE_SEPARATOR).filter(Boolean)

  let node = tree

  for (const segment of parents) {
    const existing = node[segment]
    const child = isMessageTree(existing) ? { ...existing } : {}

    node[segment] = child
    node = child
  }

  const existing = node[leaf]
  node[leaf] = isMessageTree(existing) ? mergeMessages({ existing, messages }) : messages
}

export const overlayMessages = ({
  base,
  entries,
}: {
  readonly base: AbstractIntlMessages
  readonly entries: readonly NamespaceEntry[]
}): AbstractIntlMessages => {
  const tree = { ...base }

  for (const [namespace, messages] of entries) {
    insertNamespace({ messages, namespace, tree })
  }

  return tree
}

export const buildMessageTree = (entries: readonly NamespaceEntry[]): AbstractIntlMessages => overlayMessages({ base: {}, entries })
