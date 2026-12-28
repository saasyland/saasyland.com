import type { JSX, ReactNode } from "react"

import { ChevronDownIcon, Globe } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { getLocaleName } from "~/src/modules/_core/utils/locale"

import { LocaleMenu } from "~/src/presentation/components/custom/locale/locale-menu"
import { LocaleMenuList } from "~/src/presentation/components/custom/locale/locale-menu-list"
import { LocaleMenuTrigger } from "~/src/presentation/components/custom/locale/locale-menu-trigger"

const MENU_ID = "header-locale-menu"

const SPOKEN_TRIGGER_TAGS = {
  hidden: (chunks: ReactNode) => chunks,
}

export const LocaleGlobe = (): JSX.Element => {
  const t = useTranslations("components.custom.locale-switcher")
  const currentLocale = getCurrentLocale()

  return (
    <LocaleMenu>
      <LocaleMenuTrigger
        className="flex h-9 rounded-md px-2 text-body-sm transition-colors duration-200 ease-exp [anchor-name:--header-locale-menu]"
        popoverTarget={MENU_ID}
      >
        <Globe aria-hidden className="size-4" strokeWidth={1.5} />
        <span aria-hidden>{new Intl.Locale(currentLocale).language.toUpperCase()}</span>
        <ChevronDownIcon
          aria-hidden
          className="-ms-0.5 size-3 opacity-70 transition-transform duration-300 group-has-[:popover-open]:rotate-180"
        />
        <span className="sr-only">{t.rich("trigger", { ...SPOKEN_TRIGGER_TAGS, language: getLocaleName(currentLocale) })}</span>
      </LocaleMenuTrigger>
      <LocaleMenuList
        className="[position-anchor:--header-locale-menu] [position-area:block-end_span-inline-start] supports-[position-area:top]:mt-2"
        id={MENU_ID}
      />
    </LocaleMenu>
  )
}
