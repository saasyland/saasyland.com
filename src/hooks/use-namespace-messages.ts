import { type UseSuspenseQueryResult, useSuspenseQueries } from "@tanstack/react-query"

import { messagesQueryOptions } from "~/src/integrations/use-intl/i18n.messages"
import { type NamespaceEntry, buildMessageTree } from "~/src/integrations/use-intl/i18n.tree"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

const combineMessages = (results: readonly UseSuspenseQueryResult<NamespaceEntry>[]) =>
  buildMessageTree(results.map((result) => result.data))

export const useNamespaceMessages = (namespaces: readonly string[]) => {
  const locale = getCurrentLocale()

  return useSuspenseQueries({
    combine: combineMessages,
    queries: namespaces.map((namespace) => messagesQueryOptions({ locale, namespace })),
  })
}
