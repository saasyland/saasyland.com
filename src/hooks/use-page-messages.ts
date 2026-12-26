import { useMatches } from "@tanstack/react-router"

import { ROOT_NAMESPACES } from "~/src/integrations/use-intl/i18n.messages"

import { useNamespaceMessages } from "~/src/hooks/use-namespace-messages"

export const usePageMessages = () => {
  const namespaces = useMatches({
    select: (matches) => [...new Set([...ROOT_NAMESPACES, ...matches.flatMap(({ staticData }) => staticData.namespaces ?? [])])],
    structuralSharing: true,
  })

  return useNamespaceMessages(namespaces)
}
