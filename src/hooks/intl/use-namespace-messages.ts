import { useSuspenseQueries } from "@tanstack/react-query"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"
import { combineMessages, messagesQuery } from "~/src/integrations/use-intl/i18n.messages"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

const combine = (results: readonly { readonly data: I18n["namespaceMessages"] }[]) =>
  combineMessages({ files: results.map(({ data }) => data) })

export const useNamespaceMessages = (namespaces: readonly string[]) => {
  const locale = getCurrentLocale()

  return useSuspenseQueries({ combine, queries: namespaces.map((namespace) => messagesQuery({ locale, namespace })) })
}
