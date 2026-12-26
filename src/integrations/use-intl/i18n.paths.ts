import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import {
  CALLBACK_URL_PARAM,
  HREF_PATHNAME_REGEX,
  LOCALE_SEGMENT_REGEX,
  PAGE_PATH_REGEX,
  TRAILING_SLASHES_REGEX,
  X_DEFAULT_HREFLANG,
} from "~/src/integrations/use-intl/i18n.constants"

import { ROUTES } from "~/src/routes"

const SUPPORTED_LOCALE_SET = new Set<string>(I18N.SUPPORTED_LOCALES)

const PREFIXED_LOCALES = I18N.SUPPORTED_LOCALES.filter((locale) => locale !== I18N.DEFAULT_LOCALE)

export const isSupportedLocale = (locale: string): locale is SupportedLocale => SUPPORTED_LOCALE_SET.has(locale)

export const isPagePath = (pathname: string): boolean => PAGE_PATH_REGEX.test(pathname)

const localeSegment = (pathname: string): string => LOCALE_SEGMENT_REGEX.exec(pathname)?.groups?.["locale"] ?? ""

const withoutLocaleSegment = (pathname: string): string => pathname.replace(LOCALE_SEGMENT_REGEX, "/")

const extractLocaleFromPath = (pathname: string): SupportedLocale | undefined => {
  const segment = localeSegment(pathname)

  return PREFIXED_LOCALES.find((locale) => locale === segment)
}

export const localeOfPath = (pathname: string): SupportedLocale => extractLocaleFromPath(pathname) ?? I18N.DEFAULT_LOCALE

export const localeOfCallbackURL = (url: string): SupportedLocale => {
  const link = new URL(url)
  const callback = URL.parse(link.searchParams.get(CALLBACK_URL_PARAM) ?? ROUTES.HOME, link)

  return localeOfPath(callback?.pathname ?? ROUTES.HOME)
}

export const deLocalizePathname = (pathname: string): string => {
  if (isSupportedLocale(localeSegment(pathname))) {
    return withoutLocaleSegment(pathname)
  }

  return pathname
}

export const localizePathname = ({ locale, pathname }: { locale: SupportedLocale; pathname: string }): string => {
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

export const localizeHref = ({ href, locale }: { href: string; locale: SupportedLocale }): string =>
  href.replace(HREF_PATHNAME_REGEX, (pathname) => localizePathname({ locale, pathname }))

export const canonicalizePathname = (requested: string): string => {
  const pathname = requested.replace(TRAILING_SLASHES_REGEX, "")
  const segment = localeSegment(pathname)
  const locale = I18N.SUPPORTED_LOCALES.find((supported) => segment === supported || segment === new Intl.Locale(supported).language) ?? ""

  if (isSupportedLocale(locale)) {
    return localizePathname({ locale, pathname: withoutLocaleSegment(pathname) })
  }

  return pathname
}

type LocaleLink =
  | { readonly href: string; readonly hrefLang: string; readonly rel: "alternate" }
  | { readonly href: string; readonly rel: "canonical" }

export const localeLinks = ({ origin, pathname }: { origin: string; pathname: string }): LocaleLink[] => {
  const basePath = deLocalizePathname(pathname)

  return [
    { href: `${origin}${pathname}`, rel: "canonical" },
    ...I18N.SUPPORTED_LOCALES.map((locale) => ({
      href: `${origin}${localizePathname({ locale, pathname: basePath })}`,
      hrefLang: locale,
      rel: "alternate" as const,
    })),
    { href: `${origin}${basePath}`, hrefLang: X_DEFAULT_HREFLANG, rel: "alternate" },
  ]
}
