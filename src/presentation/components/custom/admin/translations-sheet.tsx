import { type JSX, type ReactNode, useState } from "react"

import { Filter, Languages, Search } from "lucide-react"
import { useFilter } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { LOCALE_STATE } from "~/src/modules/_core/constants/locale"

import type { FormLocale } from "~/src/hooks/use-form-locale"

import { isFilled } from "~/src/lib/localized-form"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Input } from "~/src/presentation/components/shadcn/input"
import {
  Sheet,
  SheetClose,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "~/src/presentation/components/shadcn/sheet"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/src/presentation/components/shadcn/tabs"
import { Toggle } from "~/src/presentation/components/shadcn/toggle"

import { FormLanguagesStateIcon } from "~/src/presentation/components/custom/admin/form-languages-state-icon"

const SOURCE_FIRST = [I18N.DEFAULT_LOCALE, ...I18N.SUPPORTED_LOCALES.filter((locale) => locale !== I18N.DEFAULT_LOCALE)]

interface Translation<TText extends string> {
  readonly label: string
  readonly language: SupportedLocale
  readonly text: TText
}

interface TranslationsSheetProps<TText extends string> {
  readonly children: (translation: Translation<TText>) => ReactNode
  readonly fields: readonly { readonly id: TText; readonly label: string }[]
  readonly languages: FormLocale<TText>
}

export const TranslationsSheet = <TText extends string>({ children, fields, languages }: TranslationsSheetProps<TText>): JSX.Element => {
  const t = useTranslations()
  const [query, setQuery] = useState("")
  const [shown, setShown] = useState<ReadonlyMap<TText, ReadonlySet<SupportedLocale>>>()

  const { contains } = useFilter({ sensitivity: "base" })

  const missingIn = (field: TText): readonly SupportedLocale[] =>
    I18N.SUPPORTED_LOCALES.filter((locale) => !isFilled({ locale, value: languages.texts[field] }))
  const rowsOf = (field: TText): readonly SupportedLocale[] =>
    SOURCE_FIRST.filter(
      (locale) => (shown?.get(field)?.has(locale) ?? true) && (contains(t(`locales.${locale}`), query) || contains(locale, query)),
    )

  return (
    <SheetTrigger
      onOpenChange={() => {
        languages.revalidate()
      }}
    >
      <Button size="sm" variant="outline">
        <Languages aria-hidden strokeWidth={1.75} />
        {t("pages.admin.components.formLanguages.panel.open")}
      </Button>
      <Sheet className="w-full data-[side=right]:sm:max-w-xl">
        <SheetHeader className="border-b border-border pr-12">
          <SheetTitle>{t("pages.admin.components.formLanguages.panel.title")}</SheetTitle>
          <SheetDescription>{t("pages.admin.components.formLanguages.panel.description")}</SheetDescription>
        </SheetHeader>
        <Tabs
          className="min-h-0 flex-1 gap-0"
          onSelectionChange={() => {
            languages.revalidate()
          }}
        >
          <div className="flex flex-col gap-3 border-b border-border px-4 pb-3">
            <TabsList
              aria-label={t("pages.admin.components.formLanguages.panel.fields")}
              className="w-full justify-start overflow-x-auto"
              variant="line"
            >
              {fields.map((field) => (
                <TabsTrigger className="flex-none" id={field.id} key={field.id}>
                  {field.label}
                  <span className="text-spec font-normal text-muted-foreground tabular-nums">
                    {t("pages.admin.components.formLanguages.panel.missing", { count: missingIn(field.id).length })}
                  </span>
                </TabsTrigger>
              ))}
            </TabsList>
            <div className="flex flex-wrap items-center gap-3">
              <div className="group relative min-w-0 flex-1 basis-48">
                <Search
                  aria-hidden
                  className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-foreground"
                />
                <Input
                  aria-label={t("pages.admin.components.formLanguages.panel.search")}
                  className="h-8 pl-8"
                  onChange={(event) => {
                    setQuery(event.target.value)
                    languages.revalidate()
                  }}
                  placeholder={t("pages.admin.components.formLanguages.panel.search")}
                  type="search"
                  value={query}
                />
              </div>
              <Toggle
                isSelected={shown !== undefined}
                onChange={(isSelected) => {
                  languages.revalidate()
                  if (!isSelected) {
                    setShown(undefined)

                    return
                  }

                  setShown(new Map(fields.map((field) => [field.id, new Set(missingIn(field.id))])))
                }}
                variant="outline"
              >
                <Filter aria-hidden strokeWidth={1.75} />
                {t("pages.admin.components.formLanguages.panel.missingOnly")}
              </Toggle>
            </div>
          </div>
          {fields.map((field) => {
            const rows = rowsOf(field.id)

            return (
              <TabsContent className="custom-scrollbar min-h-0 overflow-y-auto px-4" id={field.id} key={field.id}>
                <ul className="flex flex-col divide-y divide-border">
                  {rows.length === 0 && (
                    <li className="py-6 text-center text-body-sm text-muted-foreground">
                      {t("pages.admin.components.formLanguages.noMatch")}
                    </li>
                  )}
                  {rows.map((locale) => (
                    <li className="flex items-start gap-3 py-3" data-locale={locale} key={locale}>
                      <span className="pt-0.5">
                        <FormLanguagesStateIcon
                          state={isFilled({ locale, value: languages.texts[field.id] }) ? LOCALE_STATE.COMPLETE : LOCALE_STATE.MISSING}
                        />
                      </span>
                      <div className="min-w-0 flex-1">{children({ label: t(`locales.${locale}`), language: locale, text: field.id })}</div>
                    </li>
                  ))}
                </ul>
              </TabsContent>
            )
          })}
        </Tabs>
        <SheetFooter className="border-t border-border">
          <SheetClose className="self-end" variant="default">
            {t("pages.admin.components.formLanguages.panel.done")}
          </SheetClose>
        </SheetFooter>
      </Sheet>
    </SheetTrigger>
  )
}
