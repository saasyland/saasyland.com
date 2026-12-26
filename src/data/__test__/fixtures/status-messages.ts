import {
  type MessageFormatElement,
  type SelectElement,
  isPluralElement,
  isSelectElement,
  isTagElement,
  parse,
} from "@formatjs/icu-messageformat-parser"
import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { FEATURE_STATUS } from "~/src/data/navigation.constants"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

const MESSAGES_DIRECTORY = join(import.meta.dirname, "../../../../messages")

export const STATUS_VARIANTS = [FEATURE_STATUS.AVAILABLE, "other"]

export interface Message {
  readonly id: string
  readonly nodes: MessageFormatElement[]
  readonly value: string
}

const flatten = ({ node, prefix = "" }: { readonly node: unknown; readonly prefix?: string }): [string, string][] => {
  if (typeof node === "string") {
    return [[prefix, node]]
  }

  return Object.entries(node ?? {}).flatMap(([key, value]) => flatten({ node: value, prefix: prefix === "" ? key : `${prefix}.${key}` }))
}

const readJson = ({ file, locale }: { readonly file: string; readonly locale: SupportedLocale }): unknown =>
  JSON.parse(readFileSync(join(MESSAGES_DIRECTORY, locale, file), "utf8"))

export const readMessages = (locale: SupportedLocale): Message[] =>
  readdirSync(join(MESSAGES_DIRECTORY, locale))
    .filter((file) => file.endsWith(".json"))
    .flatMap((file) =>
      flatten({ node: readJson({ file, locale }) }).map(([key, value]) => ({ id: `${file}:${key}`, nodes: parse(value), value })),
    )

export const childrenOf = (node: MessageFormatElement): MessageFormatElement[][] => {
  if (isSelectElement(node) || isPluralElement(node)) {
    return Object.values(node.options).map((option) => option.value)
  }

  return isTagElement(node) ? [node.children] : []
}

export const selectsOn = ({
  names,
  nodes,
}: {
  readonly names: readonly string[]
  readonly nodes: readonly MessageFormatElement[]
}): SelectElement[] =>
  nodes.flatMap((node) => [
    ...(isSelectElement(node) && names.includes(node.value) ? [node] : []),
    ...childrenOf(node).flatMap((children) => selectsOn({ names, nodes: children })),
  ])

export const optionNames = ({ options }: SelectElement): string[] => Object.keys(options).toSorted(codeUnitOrder)
