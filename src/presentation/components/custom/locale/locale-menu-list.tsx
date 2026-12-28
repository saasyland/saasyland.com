import type { ComponentProps, JSX } from "react"

import { useLocation } from "@tanstack/react-router"
import { CheckIcon } from "lucide-react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"
import { deLocalizePathname, localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { getLocaleName } from "~/src/modules/_core/utils/locale"

import { settleLocaleSuggestion } from "~/src/lib/browser/locale-suggestion"

export const LocaleMenuList = ({ className, ...props }: Readonly<Omit<ComponentProps<"ul">, "children">>): JSX.Element => {
  const pathname = useLocation({ select: (location) => deLocalizePathname(location.pathname) })
  const currentLocale = getCurrentLocale()

  return (
    <ul
      className={cn(
        "min-w-40 rounded-lg border border-border bg-background p-1 shadow-lg [position-try-fallbacks:flip-inline,flip-block,flip-block_flip-inline] supports-[position-area:top]:inset-auto supports-[position-area:top]:m-0",
        className,
      )}
      popover="auto"
      {...props}
    >
      {I18N.SUPPORTED_LOCALES.map((locale) => (
        <li key={locale}>
          <a
            className="flex items-center justify-between gap-4 rounded-sm px-2 py-1.5 text-body whitespace-nowrap text-muted-foreground transition-colors duration-200 hover:bg-foreground/5 hover:text-foreground aria-[current]:text-foreground"
            {...(locale === currentLocale && { "aria-current": "true" })}
            href={localizePathname({ locale, pathname })}
            hrefLang={locale}
            lang={locale}
            onClick={settleLocaleSuggestion}
            onMouseDown={(event) => {
              event.preventDefault()
            }}
          >
            {getLocaleName(locale)}
            {locale === currentLocale && <CheckIcon aria-hidden className="size-4 shrink-0" />}
          </a>
        </li>
      ))}
    </ul>
  )
}
