import { useState } from "react"

import { useSelector } from "@tanstack/react-form"
import { deepEqual } from "@tanstack/react-router"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { isSupportedLocale } from "~/src/integrations/use-intl/i18n.paths"

import type { LocalizedText } from "~/src/modules/_core/utils/localized-text"

import { type FormErrors, type LocaleStatus, type LocalizedEntry, invalidLocales, localeStatuses } from "~/src/lib/forms/localized-form"

interface LocalizedFormState<TValues> extends FormErrors {
  readonly values: TValues
}

interface LocalizedForm<TValues> {
  readonly store: {
    readonly get: () => LocalizedFormState<TValues>
    readonly subscribe: (listener: (state: LocalizedFormState<TValues>) => void) => { readonly unsubscribe: () => void }
  }
  readonly validate: (cause: "change") => unknown
}

export interface FormLocale<TText extends string = string> {
  readonly locale: SupportedLocale
  readonly revalidate: () => void
  readonly setLocale: (locale: SupportedLocale) => void
  readonly showFirstInvalid: () => void
  readonly statuses: readonly LocaleStatus[]
  readonly texts: Readonly<Record<TText, LocalizedText>>
}

export const useFormLocale = <TValues, TText extends string>({
  form,
  localized,
}: {
  readonly form: LocalizedForm<TValues>
  readonly localized: (values: TValues) => {
    readonly lists?: readonly LocalizedEntry[]
    readonly texts: Readonly<Record<TText, LocalizedText>>
  }
}): FormLocale<TText> => {
  const [shownLocale, setShownLocale] = useState<SupportedLocale>(I18N.DEFAULT_LOCALE)

  const { lists = [], texts } = useSelector(form.store, (state) => localized(state.values), { compare: deepEqual })
  const invalid = useSelector(form.store, invalidLocales, { compare: deepEqual })

  const revalidate = (): void => {
    void form.validate("change")
  }

  const setLocale = (next: SupportedLocale): void => {
    setShownLocale(next)
    revalidate()
  }

  const showFirstInvalid = (): void => {
    const [first = ""] = invalidLocales(form.store.get())
    if (isSupportedLocale(first)) {
      setLocale(first)
    }
  }

  return {
    locale: shownLocale,
    revalidate,
    setLocale,
    showFirstInvalid,
    statuses: localeStatuses({ invalid, values: [...Object.values<LocalizedText>(texts), ...lists.flat()] }),
    texts,
  }
}
