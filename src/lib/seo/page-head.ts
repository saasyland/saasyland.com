import { type AnyRouteMatch, isNotFound, trimPathRight } from "@tanstack/react-router"
import type { TranslationValues } from "use-intl"

import type { Router } from "~/src/integrations/tanstack-router/router.types"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"
import { cachedTranslator } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { SEO } from "~/src/modules/_core/constants/seo"
import type { Seo } from "~/src/modules/_core/types/seo"

import { buildPageHead, buildTitle } from "~/src/lib/seo/seo"

import { APP_NAME } from "~/src/presentation/branding"

export const loadPageTexts = async ({
  namespace,
  queryClient,
  values = {},
}: Pick<Router["context"], "queryClient"> & { readonly namespace: string; readonly values?: TranslationValues }) => {
  const translate = await cachedTranslator({ locale: getCurrentLocale(), namespace, queryClient })
  const args = { appName: APP_NAME, ...values }

  return { description: translate("metadata.description", args), title: translate("metadata.title", args) }
}

const notFoundHead = async ({ queryClient }: Pick<Router["context"], "queryClient">) => {
  const { description, title } = await loadPageTexts({ namespace: NAMESPACES.ERRORS.NOT_FOUND, queryClient })

  return {
    meta: [
      { title: buildTitle({ locale: getCurrentLocale(), title }) },
      { content: description, name: "description" },
      { content: SEO.ROBOTS.NOINDEX, name: "robots" },
    ],
  }
}

export const pageHead = async ({
  match,
}: {
  readonly match: Pick<AnyRouteMatch, "error" | "pathname" | "staticData" | "status"> & {
    readonly context: Pick<Router["context"], "queryClient">
    readonly loaderData?: { readonly metadata: Partial<Seo["pageHead"]> & { readonly values?: TranslationValues } } | void
  }
}) => {
  const { queryClient } = match.context

  if (isNotFound(match.error)) {
    return notFoundHead({ queryClient })
  }

  const locale = getCurrentLocale()
  const pathname = trimPathRight(match.pathname)

  if (match.status === "error") {
    return buildPageHead({ isNoindex: true, locale, pathname })
  }

  const { namespace } = match.staticData
  const { values = {}, ...metadata } = match.loaderData?.metadata ?? {}
  const texts = namespace && (await loadPageTexts({ namespace, queryClient, values }))

  return buildPageHead({ locale, pathname, ...texts, ...metadata })
}
