import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { ROUTES } from "~/src/routes"

const SUPPORTED_LOCALE_SET = new Set<string>(I18N.SUPPORTED_LOCALES)

const PREFIXED_LOCALES = I18N.SUPPORTED_LOCALES.filter((locale) => locale !== I18N.DEFAULT_LOCALE)

export const isSupportedLocale = (locale: string): locale is I18n["locale"] => SUPPORTED_LOCALE_SET.has(locale)

export const isPagePath = (pathname: string): boolean => I18N.PATHNAME_REGEX.PAGE.test(pathname)

const localeSegment = (pathname: string): string => I18N.PATHNAME_REGEX.LOCALE_SEGMENT.exec(pathname)?.groups?.["locale"] ?? ""

const withoutLocaleSegment = (pathname: string): string => pathname.replace(I18N.PATHNAME_REGEX.LOCALE_SEGMENT, "/")

const extractLocaleFromPath = (pathname: string): I18n["locale"] | undefined => {
  const segment = localeSegment(pathname)

  return PREFIXED_LOCALES.find((locale) => locale === segment)
}

export const localeOfPath = (pathname: string): I18n["locale"] => extractLocaleFromPath(pathname) ?? I18N.DEFAULT_LOCALE

export const localeOfCallbackURL = (url: string): I18n["locale"] => {
  const link = new URL(url)
  const callback = URL.parse(link.searchParams.get(I18N.CALLBACK_URL_PARAM) ?? ROUTES.HOME, link)

  return localeOfPath(callback?.pathname ?? ROUTES.HOME)
}

export const deLocalizePathname = (pathname: string): string => {
  if (isSupportedLocale(localeSegment(pathname))) {
    return withoutLocaleSegment(pathname)
  }

  return pathname
}

export const localizePathname = ({ locale, pathname }: { locale: I18n["locale"]; pathname: string }): string => {
  const basePath = deLocalizePathname(pathname)
  const isPage = isPagePath(pathname) && !pathname.startsWith("//")

  if (isPage && locale === I18N.DEFAULT_LOCALE) {
    return basePath
  }

  if (isPage) {
    return basePath === "/" ? `/${locale}` : `/${locale}${basePath}`
  }

  return pathname
}

export const localizeHref = ({ href, locale }: { href: string; locale: I18n["locale"] }): string =>
  href.replace(I18N.PATHNAME_REGEX.BEFORE_SEARCH, (pathname) => localizePathname({ locale, pathname }))

export const canonicalizePathname = (requested: string): string => {
  const pathname = requested.replace(I18N.PATHNAME_REGEX.TRAILING_SLASHES, "")
  const segment = localeSegment(pathname)
  const locale = I18N.SUPPORTED_LOCALES.find((supported) => segment === supported || segment === new Intl.Locale(supported).language) ?? ""

  if (isSupportedLocale(locale)) {
    return localizePathname({ locale, pathname: withoutLocaleSegment(pathname) })
  }

  return pathname
}

export const localeLinks = ({ origin, pathname }: { readonly origin: string; readonly pathname: string }) => {
  const basePath = deLocalizePathname(pathname)

  return [
    { href: `${origin}${pathname}`, rel: "canonical" as const },
    ...I18N.SUPPORTED_LOCALES.map((locale) => ({
      href: `${origin}${localizePathname({ locale, pathname: basePath })}`,
      hrefLang: locale,
      rel: "alternate" as const,
    })),
    { href: `${origin}${basePath}`, hrefLang: I18N.X_DEFAULT_HREFLANG, rel: "alternate" as const },
  ]
}
