import type { ComponentProps, JSX, ReactNode } from "react"

import { useRouterState } from "@tanstack/react-router"
import { CheckIcon, ChevronDownIcon, Globe } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { deLocalizePathname, isSupportedLocale, localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { getLocaleName } from "~/src/modules/_core/constants/locale"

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

const SUMMARY_CLASS =
  "inline-flex min-h-6 cursor-pointer list-none items-center gap-1.5 rounded-sm text-body whitespace-nowrap text-muted-foreground transition-colors duration-300 select-none hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring group-open:text-foreground [&::-webkit-details-marker]:hidden"

const GLOBE_CLASS =
  "flex h-9 cursor-pointer list-none items-center gap-1.5 rounded-md px-2 text-body-sm text-muted-foreground transition-colors duration-200 ease-exp select-none hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring group-open:text-foreground [&::-webkit-details-marker]:hidden"

const MENU_CLASS = "absolute end-0 z-50 min-w-40 rounded-lg border border-border bg-background p-1 shadow-lg"

const ITEM_CLASS =
  "flex items-center justify-between gap-4 rounded-sm px-2 py-1.5 text-body whitespace-nowrap text-muted-foreground transition-colors duration-200 hover:bg-foreground/5 hover:text-foreground aria-[current]:text-foreground"

const TRIGGER_TAGS = {
  hidden: (chunks: ReactNode) => <span className="sr-only">{chunks}</span>,
}

const SPOKEN_TRIGGER_TAGS = {
  hidden: (chunks: ReactNode) => chunks,
}

type LocaleMenuProps = Omit<ComponentProps<"details">, "children"> & {
  readonly children: ReactNode
  readonly menuClassName: string
  readonly summaryClassName: string
}

const LocaleMenu = ({ children, className, menuClassName, summaryClassName, ...props }: LocaleMenuProps): JSX.Element => {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const currentLocale = getCurrentLocale()

  const basePath = deLocalizePathname(pathname)

  return (
    <details
      className={cn("group relative", className)}
      {...props}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          event.currentTarget.open = false
        }
      }}
    >
      <summary
        className={summaryClassName}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.currentTarget.parentElement?.removeAttribute("open")
          }
        }}
      >
        {children}
      </summary>

      <ul className={cn(MENU_CLASS, menuClassName)}>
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
    </details>
  )
}

const LocaleSwitcher = (props: ComponentProps<"details">): JSX.Element => {
  const t = useTranslations("components.custom.locale-switcher")

  return (
    <LocaleMenu {...props} menuClassName="bottom-full mb-3" summaryClassName={SUMMARY_CLASS}>
      {t.rich("trigger", { ...TRIGGER_TAGS, language: getLocaleName(getCurrentLocale()) })}
      <ChevronDownIcon aria-hidden className="size-3.5 opacity-70 transition-transform duration-300 group-open:rotate-180" />
    </LocaleMenu>
  )
}

const LocaleGlobe = (props: ComponentProps<"details">): JSX.Element => {
  const t = useTranslations("components.custom.locale-switcher")

  return (
    <LocaleMenu {...props} menuClassName="top-full mt-2" summaryClassName={GLOBE_CLASS}>
      <Globe aria-hidden className="size-4" strokeWidth={1.5} />
      <span aria-hidden>{new Intl.Locale(getCurrentLocale()).language.toUpperCase()}</span>
      <ChevronDownIcon aria-hidden className="-ms-0.5 size-3 opacity-70 transition-transform duration-300 group-open:rotate-180" />
      <span className="sr-only">{t.rich("trigger", { ...SPOKEN_TRIGGER_TAGS, language: getLocaleName(getCurrentLocale()) })}</span>
    </LocaleMenu>
  )
}

const LocaleSelect = (): JSX.Element => {
  const pathname = useRouterState({ select: (state) => deLocalizePathname(state.location.pathname) })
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
