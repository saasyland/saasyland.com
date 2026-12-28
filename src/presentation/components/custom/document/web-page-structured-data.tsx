import type { JSX } from "react"

import { useMatch } from "@tanstack/react-router"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import type { Seo } from "~/src/modules/_core/types/seo"

import { buildWebPageStructuredData } from "~/src/lib/seo/seo"

import { StructuredData } from "~/src/presentation/components/custom/document/structured-data"

export const WebPageStructuredData = (page: Pick<Seo["webPage"], "about" | "breadcrumb" | "description" | "title">): JSX.Element => {
  const pathname = useMatch({ select: (match) => match.pathname, strict: false })

  return <StructuredData data={buildWebPageStructuredData({ ...page, locale: getCurrentLocale(), pathname })} />
}
