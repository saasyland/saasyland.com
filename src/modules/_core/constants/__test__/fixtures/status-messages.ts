import {
  type MessageFormatElement,
  type SelectElement,
  isPluralElement,
  isSelectElement,
  isTagElement,
  parse,
} from "@formatjs/icu-messageformat-parser"
import { readdirSync } from "node:fs"
import { join } from "node:path"

import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { FEATURE } from "~/src/modules/_core/constants/feature"
import type { Testing } from "~/src/modules/_core/types/testing"
import { translationsZodSchemas } from "~/src/modules/_core/zod/translations"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { readJson } from "~/src/lib/programs/read-json"
import { messageEntries } from "~/src/lib/translations/message-entries"

const MESSAGES_DIRECTORY = "messages"

export const STATUS_VARIANTS = [FEATURE.STATUS.AVAILABLE, "other"]

export const readMessages = (locale: I18n["locale"]): Testing["message"][] =>
  readdirSync(join(MESSAGES_DIRECTORY, locale))
    .filter((file) => file.endsWith(".json"))
    .flatMap((file) =>
      messageEntries(readJson({ path: join(MESSAGES_DIRECTORY, locale, file), schema: translationsZodSchemas.messages })).map(
        ([key, value]) => ({ id: `${file}:${key}`, nodes: parse(value), value }),
      ),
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
