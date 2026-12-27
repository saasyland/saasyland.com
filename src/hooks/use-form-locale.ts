import { useState } from "react"

import { useSelector } from "@tanstack/react-form"
import { deepEqual } from "@tanstack/react-router"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { isSupportedLocale } from "~/src/integrations/use-intl/i18n.paths"

import type { LocalizedText } from "~/src/modules/_core/utils/localized-text"

import { type FormErrors, type LocaleStatus, type LocalizedValue, invalidLocales, localeStatuses } from "~/src/lib/forms/localized-form"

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

export const useFormLocale = <TText extends string, TValues extends Readonly<Record<TText, LocalizedText>>>({
  form,
  lists = () => [],
  texts,
}: {
  readonly form: LocalizedForm<TValues>
  readonly lists?: (values: TValues) => readonly LocalizedValue[]
  readonly texts: readonly TText[]
}): FormLocale<TText> => {
  const [shownLocale, setShownLocale] = useState<SupportedLocale>(I18N.DEFAULT_LOCALE)

  const localized = (values: TValues): readonly LocalizedValue[] => [...texts.map((text) => values[text]), ...lists(values)]

  const values = useSelector(form.store, (state) => state.values, {
    compare: (previous, next) => deepEqual(localized(previous), localized(next)),
  })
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
    statuses: localeStatuses({ invalid, values: localized(values) }),
    texts: values,
  }
}
