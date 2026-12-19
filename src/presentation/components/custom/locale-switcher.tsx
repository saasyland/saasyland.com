import { type JSX, type ReactNode, useRef } from "react"

import { useLocation } from "@tanstack/react-router"
import { CheckIcon, ChevronDownIcon, Globe } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { deLocalizePathname, isSupportedLocale, localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { getLocaleName } from "~/src/modules/_core/utils/locale"

import { cn } from "~/src/lib/cn"
import { settleLocaleSuggestion } from "~/src/lib/locale-suggestion"

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "~/src/presentation/components/shadcn/select"

const TRIGGER_CLASS =
  "inline-flex min-h-6 cursor-pointer items-center gap-1.5 rounded-sm text-body whitespace-nowrap text-muted-foreground transition-colors duration-300 select-none group-has-[:popover-open]:text-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [anchor-name:--footer-locale-menu]"

const GLOBE_CLASS =
  "flex h-9 cursor-pointer items-center gap-1.5 rounded-md px-2 text-body-sm text-muted-foreground transition-colors duration-200 ease-exp select-none group-has-[:popover-open]:text-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [anchor-name:--header-locale-menu]"

const MENU_CLASS =
  "min-w-40 rounded-lg border border-border bg-background p-1 shadow-lg [position-try-fallbacks:flip-inline,flip-block,flip-block_flip-inline] supports-[position-area:top]:inset-auto supports-[position-area:top]:m-0"

const FOOTER_MENU_ID = "footer-locale-menu"

const HEADER_MENU_ID = "header-locale-menu"

const ITEM_CLASS =
  "flex items-center justify-between gap-4 rounded-sm px-2 py-1.5 text-body whitespace-nowrap text-muted-foreground transition-colors duration-200 hover:bg-foreground/5 hover:text-foreground aria-[current]:text-foreground"

const TRIGGER_TAGS = {
  hidden: (chunks: ReactNode) => <span className="sr-only">{chunks}</span>,
}

const SPOKEN_TRIGGER_TAGS = {
  hidden: (chunks: ReactNode) => chunks,
}

interface LocaleMenuProps {
  readonly children: ReactNode
  readonly id: string
  readonly menuClassName: string
  readonly triggerClassName: string
}

const LocaleMenu = ({ children, id, menuClassName, triggerClassName }: LocaleMenuProps): JSX.Element => {
  const pathname = useLocation({ select: (location) => location.pathname })
  const currentLocale = getCurrentLocale()

  const basePath = deLocalizePathname(pathname)

  const menu = useRef<HTMLUListElement>(null)

  return (
    <div
      className="group"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          menu.current?.hidePopover()
        }
      }}
    >
      <button className={triggerClassName} popoverTarget={id} tabIndex={0} type="button">
        {children}
      </button>

      <ul className={cn(MENU_CLASS, menuClassName)} id={id} popover="auto" ref={menu}>
        {I18N.SUPPORTED_LOCALES.map((locale) => (
          <li key={locale}>
            <a
              className={ITEM_CLASS}
              {...(locale === currentLocale && { "aria-current": "true" })}
              href={localizePathname({ locale, pathname: basePath })}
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
    </div>
  )
}

const LocaleSwitcher = (): JSX.Element => {
  const t = useTranslations("components.custom.locale-switcher")

  return (
    <LocaleMenu
      id={FOOTER_MENU_ID}
      menuClassName="[position-anchor:--footer-locale-menu] [position-area:block-start_span-inline-start] supports-[position-area:top]:mb-3"
      triggerClassName={TRIGGER_CLASS}
    >
      {t.rich("trigger", { ...TRIGGER_TAGS, language: getLocaleName(getCurrentLocale()) })}
      <ChevronDownIcon aria-hidden className="size-3.5 opacity-70 transition-transform duration-300 group-has-[:popover-open]:rotate-180" />
    </LocaleMenu>
  )
}

const LocaleGlobe = (): JSX.Element => {
  const t = useTranslations("components.custom.locale-switcher")

  return (
    <LocaleMenu
      id={HEADER_MENU_ID}
      menuClassName="[position-anchor:--header-locale-menu] [position-area:block-end_span-inline-start] supports-[position-area:top]:mt-2"
      triggerClassName={GLOBE_CLASS}
    >
      <Globe aria-hidden className="size-4" strokeWidth={1.5} />
      <span aria-hidden>{new Intl.Locale(getCurrentLocale()).language.toUpperCase()}</span>
      <ChevronDownIcon
        aria-hidden
        className="-ms-0.5 size-3 opacity-70 transition-transform duration-300 group-has-[:popover-open]:rotate-180"
      />
      <span className="sr-only">{t.rich("trigger", { ...SPOKEN_TRIGGER_TAGS, language: getLocaleName(getCurrentLocale()) })}</span>
    </LocaleMenu>
  )
}

const LocaleSelect = (): JSX.Element => {
  const pathname = useLocation({ select: (location) => deLocalizePathname(location.pathname) })
  const currentLocale = getCurrentLocale()
  const t = useTranslations("components.custom.locale-switcher")

  return (
    <Select
      className="w-full"
      fieldLabel={t("label")}
      fieldLabelClassName="sr-only"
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
            if (selectedText.length > 0) {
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

export { LocaleGlobe, LocaleSelect, LocaleSwitcher }
