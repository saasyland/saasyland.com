import { type QueryClient, queryOptions } from "@tanstack/react-query"
import { type AbstractIntlMessages, createTranslator } from "use-intl"
import * as zod from "zod"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { type NamespaceEntry, toNamespace } from "~/src/integrations/use-intl/i18n.tree"

import { APP_NAME } from "~/src/presentation/branding"

const MESSAGES_QUERY_KEY = "i18n-messages"

const MESSAGES_CACHING = { gcTime: Infinity, staleTime: Infinity }

const pageMetadataSchema = zod.object({ description: zod.string(), title: zod.string() })

type PageMetadata = zod.infer<typeof pageMetadataSchema>

const rootMessagePaths = Object.keys(
  import.meta.glob([
    "../../../messages/*/common.json",
    "../../../messages/*/components.*.json",
    "../../../messages/*/dashboard.*.json",
    "../../../messages/*/errors*.json",
    "../../../messages/*/navigation.*.json",
  ]),
)

export const ROOT_NAMESPACES = [...new Set(rootMessagePaths.map((path) => toNamespace(path)))]

const modulePath = ({ locale, namespace }: { locale: SupportedLocale; namespace: string }): string =>
  `../../../messages/${locale}/${namespace}.json`

const missingNamespace = ({ locale, namespace }: { locale: SupportedLocale; namespace: string }): Error =>
  new Error(`No messages/${locale}/${namespace}.json — every declared namespace needs a file per supported locale.`)

export const loadPageMetadata = async ({
  locale,
  namespace,
  values = {},
}: {
  locale: SupportedLocale
  namespace: string
  values?: Readonly<Record<string, number | string>>
}): Promise<PageMetadata> => {
  const { metadata } = await loadNamespace({ locale, namespace })
  const parsed = pageMetadataSchema.safeParse(metadata)

  if (!parsed.success) {
    throw new Error(`messages/${locale}/${namespace}.json has no page metadata — a page namespace starts with its title and description.`)
  }

  const t = createTranslator({ locale, messages: parsed.data })
  const args = { appName: APP_NAME, ...values }

  return { description: t("description", args), title: t("title", args) }
}

export function loadNamespace<TMessages extends AbstractIntlMessages>(args: {
  locale: SupportedLocale
  namespace: string
}): Promise<TMessages>
export async function loadNamespace({ locale, namespace }: { locale: SupportedLocale; namespace: string }): Promise<AbstractIntlMessages> {
  const { MESSAGE_LOADERS } = await import("~/src/integrations/use-intl/i18n.loaders")
  const load = MESSAGE_LOADERS[modulePath({ locale, namespace })]

  if (load === undefined) {
    throw missingNamespace({ locale, namespace })
  }

  return load()
}

export const messagesQueryOptions = ({ locale, namespace }: { locale: SupportedLocale; namespace: string }) =>
  queryOptions({
    ...MESSAGES_CACHING,
    meta: { public: true },
    queryFn: () => loadNamespace({ locale, namespace }),
    queryKey: [MESSAGES_QUERY_KEY, locale, namespace],
    select: (messages): NamespaceEntry => [namespace, messages],
  })

export const keepMessagesCached = (queryClient: QueryClient): void => {
  queryClient.setQueryDefaults([MESSAGES_QUERY_KEY], MESSAGES_CACHING)
}

export const preloadNamespaces = async ({
  locale,
  namespaces,
  queryClient,
}: {
  locale: SupportedLocale
  namespaces: readonly string[]
  queryClient: QueryClient
}): Promise<void> => {
  await Promise.all(
    namespaces.map((namespace) => queryClient.query({ ...messagesQueryOptions({ locale, namespace }), staleTime: "static" })),
  )
}
