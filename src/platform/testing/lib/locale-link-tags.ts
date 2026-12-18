import { localeLinks } from "~/src/integrations/use-intl/i18n.paths"

import { APP_URL } from "~/src/presentation/branding"

export const localeLinkTags = (pathname: string): string => {
  const links = localeLinks({ origin: APP_URL, pathname })

  return [
    ...links.filter(({ rel }) => rel === "canonical").map(({ href }) => `<link rel="canonical" href="${href}">`),
    ...links
      .filter(({ rel }) => rel === "alternate")
      .map(({ href, hrefLang = "" }) => `<link rel="alternate" href="${href}" hreflang="${hrefLang}">`),
  ].join("")
}
