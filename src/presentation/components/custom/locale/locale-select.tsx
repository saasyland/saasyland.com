import type { JSX } from "react"

import { useLocation } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { deLocalizePathname, isSupportedLocale, localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { getLocaleName } from "~/src/modules/_core/utils/locale"

import { settleLocaleSuggestion } from "~/src/lib/browser/locale-suggestion"

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "~/src/presentation/components/shadcn/select"

export const LocaleSelect = (): JSX.Element => {
  const pathname = useLocation({ select: (location) => deLocalizePathname(location.pathname) })
  const currentLocale = getCurrentLocale()
  const t = useTranslations("components.custom.locale-switcher")

  return (
    <Select
      aria-label={t("label")}
      className="w-full"
      onChange={(value) => {
        if (typeof value === "string" && isSupportedLocale(value)) {
          settleLocaleSuggestion()
          globalThis.location.assign(localizePathname({ locale: value, pathname }))
        }
      }}
      value={currentLocale}
    >
      <SelectTrigger className="h-9 w-full data-[size=default]:h-9">
        <SelectValue>
          {({ selectedText }) => {
            if (selectedText !== "") {
              return selectedText
            }

            return getLocaleName(currentLocale)
          }}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel>{t("label")}</SelectLabel>
          {I18N.SUPPORTED_LOCALES.map((locale) => (
            <SelectItem id={locale} key={locale} lang={locale}>
              {getLocaleName(locale)}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
