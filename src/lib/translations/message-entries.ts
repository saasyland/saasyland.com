import type { AbstractIntlMessages } from "use-intl"

import { TRANSLATIONS } from "~/src/modules/_core/constants/translations"

export const messageEntries = (messages: AbstractIntlMessages): [key: string, text: string][] =>
  Object.entries(messages).flatMap(([key, value]): [string, string][] => {
    if (typeof value === "string") {
      return [[key, value]]
    }

    return messageEntries(value).map(([path, text]) => [`${key}${TRANSLATIONS.KEY_SEPARATOR}${path}`, text])
  })
