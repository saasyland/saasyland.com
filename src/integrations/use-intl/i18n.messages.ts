import { type QueryClient, queryOptions } from "@tanstack/react-query"
import { type AbstractIntlMessages, type Messages, createTranslator } from "use-intl"
import * as zod from "zod"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { MESSAGES_CACHING, MESSAGES_QUERY_KEY } from "~/src/integrations/use-intl/i18n.constants"
import { type NamespaceEntry, buildMessageTree, toNamespace } from "~/src/integrations/use-intl/i18n.tree"

import { APP_NAME } from "~/src/presentation/branding"

const compiledMessageSchema = zod.union([zod.string(), zod.array(zod.unknown())])

const pageMetadataSchema = zod.object({ description: compiledMessageSchema, title: compiledMessageSchema })

const rootMessagePaths = Object.keys(
  import.meta.glob([
    "../../../messages/*/common.json",
    "../../../messages/*/components.*.json",
    "../../../messages/*/errors*.json",
    "../../../messages/*/navigation.*.json",
  ]),
)

const dashboardMessagePaths = Object.keys(import.meta.glob("../../../messages/*/dashboard.*.json"))

const namespacesOf = (paths: readonly string[]): string[] => [...new Set(paths.map((path) => toNamespace(path)))]

export const SIGNED_IN_NAMESPACES: readonly string[] = [
  "components.custom.account-deletion-records",
  "components.custom.checkout-button",
  "components.custom.command-palette",
  "components.custom.continue-learning",
  "components.custom.course-commands",
  "components.custom.course-progress-badge",
  "components.custom.course-unlocks",
  "components.custom.data-grid",
  "components.custom.email-verification-banner",
  "components.custom.impersonation-banner",
  "components.custom.keyboard-shortcuts",
  "components.custom.license-key-command",
  "components.custom.newsletter-card",
  "components.custom.preferences-card",
  "components.custom.range-picker",
  "components.custom.recent-orders",
  "components.custom.settings",
  "components.custom.support-address",
  "components.custom.user-status-badge",
  "components.shadcn.command",
  "components.shadcn.sidebar",
  ...namespacesOf(dashboardMessagePaths),
]

export const ROOT_NAMESPACES = namespacesOf(rootMessagePaths).filter((namespace) => !SIGNED_IN_NAMESPACES.includes(namespace))

const modulePath = ({ locale, namespace }: { locale: SupportedLocale; namespace: string }): string =>
  `../../../messages/${locale}/${namespace}.json`

const missingNamespace = ({ locale, namespace }: { locale: SupportedLocale; namespace: string }): Error =>
  new Error(`No messages/${locale}/${namespace}.json — every declared namespace needs a file per supported locale.`)

export const loadPageMetadata = async ({
  locale,
  namespace,
  queryClient,
  values = {},
}: {
  locale: SupportedLocale
  namespace: string
  queryClient?: QueryClient
  values?: Readonly<Record<string, number | string>>
}): Promise<{ description: string; title: string }> => {
  const { metadata } = await (queryClient ? loadCachedNamespace({ locale, namespace, queryClient }) : loadNamespace({ locale, namespace }))
  const parsed = pageMetadataSchema.safeParse(metadata)

  if (parsed.success) {
    const t = createTranslator<Messages>({ locale, messages: parsed.data })
    const args = { appName: APP_NAME, ...values }

    return { description: t("description", args), title: t("title", args) }
  }

  throw new Error(`messages/${locale}/${namespace}.json has no page metadata — a page namespace starts with its title and description.`)
}

export function loadNamespace<TMessages extends AbstractIntlMessages>(args: {
  locale: SupportedLocale
  namespace: string
}): Promise<TMessages>
export async function loadNamespace({ locale, namespace }: { locale: SupportedLocale; namespace: string }): Promise<AbstractIntlMessages> {
  const { MESSAGE_LOADERS } = await import("~/src/integrations/use-intl/i18n.loaders")
  const load = MESSAGE_LOADERS[modulePath({ locale, namespace })]

  if (load) {
    return load()
  }

  throw missingNamespace({ locale, namespace })
}

export const messagesQueryOptions = ({ locale, namespace }: { locale: SupportedLocale; namespace: string }) =>
  queryOptions({
    ...MESSAGES_CACHING,
    meta: { public: true },
    queryFn: () => loadNamespace({ locale, namespace }),
    queryKey: [MESSAGES_QUERY_KEY, locale, namespace],
    select: (messages): NamespaceEntry => [namespace, messages],
  })

const loadCachedNamespace = async ({
  locale,
  namespace,
  queryClient,
}: {
  locale: SupportedLocale
  namespace: string
  queryClient: QueryClient
}): Promise<AbstractIntlMessages> => {
  const [, messages] = await queryClient.query({ ...messagesQueryOptions({ locale, namespace }), staleTime: "static" })

  return messages
}

export const combineMessages = (results: readonly { readonly data: NamespaceEntry }[]): AbstractIntlMessages =>
  buildMessageTree(results.map((result) => result.data))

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
  await Promise.all(namespaces.map((namespace) => loadCachedNamespace({ locale, namespace, queryClient })))
}
