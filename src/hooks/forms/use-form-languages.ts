import { useState } from "react"

import { useSelector } from "@tanstack/react-form"
import { deepEqual } from "@tanstack/react-router"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import type { FormLanguagesState } from "~/src/modules/_core/types/form-languages-state"
import type { LocalizedText } from "~/src/modules/_core/types/localized-text"

import { invalidLocales, localeStatuses } from "~/src/lib/forms/localized-form"

type LocalizedFormState<TValues> = LocalizedText["formErrors"] & {
  readonly values: TValues
}

export const useFormLanguages = <TText extends string, TValues extends Readonly<Record<TText, LocalizedText["localizedText"]>>>({
  form,
  lists = () => [],
  texts,
}: {
  readonly form: {
    readonly store: {
      readonly get: () => LocalizedFormState<TValues>
      readonly subscribe: (listener: (state: LocalizedFormState<TValues>) => void) => { readonly unsubscribe: () => void }
    }
    readonly validate: (cause: "change") => unknown
  }
  readonly lists?: (values: TValues) => readonly LocalizedText["formValue"][]
  readonly texts: readonly TText[]
}): FormLanguagesState<TText> => {
  const [locale, setLocale] = useState<I18n["locale"]>(I18N.DEFAULT_LOCALE)

  const localized = (values: TValues): readonly LocalizedText["formValue"][] => [...texts.map((text) => values[text]), ...lists(values)]

  const invalid = useSelector(form.store, invalidLocales, { compare: deepEqual })
  const values = useSelector(form.store, (state) => state.values, {
    compare: (previous, next) => deepEqual(localized(previous), localized(next)),
  })

  const revalidate = (): void => {
    void form.validate("change")
  }

  const showLocale = (next: I18n["locale"]): void => {
    setLocale(next)
    revalidate()
  }

  const showFirstInvalid = (): void => {
    const [first] = invalidLocales(form.store.get())

    if (first) {
      showLocale(first)
    }
  }

  return {
    locale,
    revalidate,
    showFirstInvalid,
    showLocale,
    statuses: localeStatuses({ invalid, values: localized(values) }),
    texts: values,
  }
}
