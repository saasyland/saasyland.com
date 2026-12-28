import { type QueryClient, queryOptions } from "@tanstack/react-query"
import type { StaticDataRouteOption } from "@tanstack/react-router"
import { type AbstractIntlMessages, type Messages, createTranslator } from "use-intl"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

interface MessageFile {
  readonly locale: I18n["locale"]
  readonly namespace: string
}

export const loadNamespace = async ({ locale, namespace }: MessageFile): Promise<AbstractIntlMessages> => {
  const { MESSAGE_LOADERS } = await import("~/src/integrations/use-intl/i18n.loaders")
  const load = MESSAGE_LOADERS[`../../../messages/${locale}/${namespace}${I18N.MESSAGES.FILE_EXTENSION}`]

  if (load) {
    return load()
  }

  throw new Error(`messages/${locale}/${namespace}${I18N.MESSAGES.FILE_EXTENSION} does not exist.`)
}

export const loadTranslator = async ({ locale, namespace }: MessageFile) =>
  createTranslator<Messages>({ locale, messages: await loadNamespace({ locale, namespace }) })

export const pageNamespaces = (pages: readonly { readonly staticData?: StaticDataRouteOption }[]): string[] => [
  ...new Set([
    ...I18N.ROOT_NAMESPACES,
    ...pages.flatMap(({ staticData: { namespace, sharedNamespaces = [] } = {} }) =>
      namespace ? [namespace, ...sharedNamespaces] : sharedNamespaces,
    ),
  ]),
]

export const messagesQuery = ({ locale, namespace }: MessageFile) =>
  queryOptions({
    ...I18N.MESSAGES.CACHING,
    meta: { public: true },
    queryFn: () => loadNamespace({ locale, namespace }),
    queryKey: [...I18N.MESSAGES.QUERY_KEY, locale, namespace],
    select: (messages) => ({ messages, namespace }),
  })

export const cachedTranslator = async ({ locale, namespace, queryClient }: MessageFile & { readonly queryClient: QueryClient }) => {
  const { messages } = await queryClient.query(messagesQuery({ locale, namespace }))

  return createTranslator<Messages>({ locale, messages })
}

export const preloadNamespaces = async ({
  locale,
  namespaces,
  queryClient,
}: {
  readonly locale: I18n["locale"]
  readonly namespaces: readonly string[]
  readonly queryClient: QueryClient
}): Promise<void> => {
  await Promise.all(namespaces.map((namespace) => queryClient.query(messagesQuery({ locale, namespace }))))
}

const isMessageGroup = (value?: AbstractIntlMessages | string): value is AbstractIntlMessages =>
  typeof value === "object" && !Array.isArray(value)

const mergeMessages = ({
  added,
  base,
}: {
  readonly added: AbstractIntlMessages
  readonly base: AbstractIntlMessages
}): AbstractIntlMessages => {
  const merged = { ...base }

  for (const [key, value] of Object.entries(added)) {
    const current = merged[key]

    merged[key] = isMessageGroup(current) && isMessageGroup(value) ? mergeMessages({ added: value, base: current }) : value
  }

  return merged
}

const nestMessages = ({
  messages,
  path: [key, ...inner],
}: {
  readonly messages: AbstractIntlMessages
  readonly path: readonly string[]
}): AbstractIntlMessages => (key ? { [key]: nestMessages({ messages, path: inner }) } : messages)

export const combineMessages = ({
  base = {},
  files,
}: {
  readonly base?: AbstractIntlMessages
  readonly files: readonly I18n["namespaceMessages"][]
}): AbstractIntlMessages => {
  let combined = base

  for (const { messages, namespace } of files) {
    combined = mergeMessages({
      added: nestMessages({ messages, path: namespace.split(I18N.MESSAGES.NAMESPACE_SEPARATOR) }),
      base: combined,
    })
  }

  return combined
}
