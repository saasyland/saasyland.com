import type { JSX, ReactNode } from "react"

import { ChevronDownIcon } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { getLocaleName } from "~/src/modules/_core/utils/locale"

import { LocaleMenu } from "~/src/presentation/components/custom/locale/locale-menu"
import { LocaleMenuList } from "~/src/presentation/components/custom/locale/locale-menu-list"
import { LocaleMenuTrigger } from "~/src/presentation/components/custom/locale/locale-menu-trigger"

const MENU_ID = "footer-locale-menu"

const TRIGGER_TAGS = {
  hidden: (chunks: ReactNode) => <span className="sr-only">{chunks}</span>,
}

export const LocaleSwitcher = (): JSX.Element => {
  const t = useTranslations("components.custom.locale-switcher")

  return (
    <LocaleMenu>
      <LocaleMenuTrigger
        className="inline-flex min-h-6 rounded-sm text-body whitespace-nowrap transition-colors duration-300 [anchor-name:--footer-locale-menu]"
        popoverTarget={MENU_ID}
      >
        {t.rich("trigger", { ...TRIGGER_TAGS, language: getLocaleName(getCurrentLocale()) })}
        <ChevronDownIcon
          aria-hidden
          className="size-3.5 opacity-70 transition-transform duration-300 group-has-[:popover-open]:rotate-180"
        />
      </LocaleMenuTrigger>
      <LocaleMenuList
        className="[position-anchor:--footer-locale-menu] [position-area:block-start_span-inline-start] supports-[position-area:top]:mb-3"
        id={MENU_ID}
      />
    </LocaleMenu>
  )
}
