import { isNotFound } from "@tanstack/react-router"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { loadPageMetadata } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { ROBOTS } from "~/src/modules/_core/constants/seo"

import { type RouteHeadContext, buildPageHead, buildTitle } from "~/src/lib/seo/seo"

const NAMESPACE = "errors.not-found"

export const notFoundHead = async (locale: SupportedLocale) => {
  const { description, title } = await loadPageMetadata({ locale, namespace: NAMESPACE })

  return {
    meta: [
      { title: buildTitle({ locale, title }) },
      { content: description, name: "description" },
      { content: ROBOTS.NOINDEX, name: "robots" },
    ],
  }
}

interface RecordLoaderData {
  readonly locale: SupportedLocale
  readonly pathname: string
  readonly title: string
}

interface RecordHeadContext extends RouteHeadContext<RecordLoaderData | undefined> {
  readonly match: { readonly error: unknown }
}

export const recordHead =
  (listPathname: string) =>
  async ({ loaderData, match }: RecordHeadContext) => {
    if (isNotFound(match.error)) {
      return notFoundHead(getCurrentLocale())
    }

    if (loaderData) {
      const { locale, pathname, title } = loaderData

      return buildPageHead({ locale, pathname, title })
    }

    return buildPageHead({ pathname: listPathname })
  }
