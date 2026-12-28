import type { JSX } from "react"

import { useForm } from "@tanstack/react-form"
import { screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vite-plus/test"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"
import { formattedText, matchableText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { LOCALIZED_TEXT } from "~/src/modules/_core/constants/localized-text"
import type { LocalizedText } from "~/src/modules/_core/types/localized-text"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { useFormLanguages } from "~/src/hooks/forms/use-form-languages"

import { fill } from "~/src/lib/testing/lib/fill"
import { present } from "~/src/lib/testing/lib/present"

import { Button } from "~/src/presentation/components/shadcn/button"

import { renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { TextInput } from "~/src/presentation/components/custom/admin/__test__/text-input"
import { FormLanguages } from "~/src/presentation/components/custom/admin/form-languages"
import { TranslationsSheet } from "~/src/presentation/components/custom/admin/translations-sheet"

import locales from "~/messages/en-US/locales.json"
import labels from "~/messages/en-US/pages.admin.json"

const copy = labels.components.formLanguages
const TOO_LONG = "x".repeat(LOCALIZED_TEXT.MAX_LENGTH + 1)

interface Values {
  readonly summary: LocalizedText["localizedText"]
  readonly title: LocalizedText["localizedText"]
}

const DEFAULTS: Values = { summary: {}, title: { [I18N.DEFAULT_LOCALE]: "" } }

const LocalizedForm = ({ onSave }: { readonly onSave: (values: Values) => void }): JSX.Element => {
  const form = useForm({
    defaultValues: DEFAULTS,
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      onSave(value)
    },

    validators: { onChange: testingZodSchemas.localizedForm },
  })
  const languages = useFormLanguages({ form, texts: ["summary", "title"] })

  return (
    <form
      noValidate
      onSubmit={(event) => {
        void submitForm({ event, form, revealInvalid: languages.showFirstInvalid })
      }}
    >
      <FormLanguages languages={languages}>
        <TranslationsSheet
          fields={[
            { id: "title", label: "Title" },
            { id: "summary", label: "Summary" },
          ]}
          languages={languages}
        >
          {({ label, language, text }) => (
            <form.Field name={`${text}.${language}`}>
              {(field) => <TextInput field={field} id={`panel-${text}-${language}`} label={label} lang={language} />}
            </form.Field>
          )}
        </TranslationsSheet>
      </FormLanguages>
      <form.Field key={`title-${languages.locale}`} name={`title.${languages.locale}`}>
        {(field) => <TextInput field={field} id="title" label="Title" lang={languages.locale} />}
      </form.Field>
      <form.Field key={`summary-${languages.locale}`} name={`summary.${languages.locale}`}>
        {(field) => <TextInput field={field} id="summary" label="Summary" lang={languages.locale} />}
      </form.Field>
      <Button type="submit">Save</Button>
    </form>
  )
}

const renderForm = () => {
  const onSave = vi.fn<(values: Values) => void>()
  renderAdmin({ ui: <LocalizedForm onSave={onSave} /> })

  return { onSave, user: userEvent.setup({ delay: null }) }
}

const languagePicker = (): HTMLElement => screen.getByRole("button", { name: new RegExp(copy.label, "u") })

const chooseLanguage = async ({
  locale,
  user,
}: {
  readonly locale: I18n["locale"]
  readonly user: ReturnType<typeof userEvent.setup>
}): Promise<void> => {
  await user.click(languagePicker())
  await user.click(await screen.findByRole("option", { name: new RegExp(locale, "u") }))
}

const progress = (complete: number): string =>
  matchableText({ message: copy.progress, values: { complete, total: I18N.SUPPORTED_LOCALES.length } })

describe(FormLanguages, () => {
  it("keeps one compact control for every supported language, however many there are", async () => {
    const { user } = renderForm()

    expect(screen.queryByRole("tablist")).toBeNull()
    expect(screen.getAllByRole("button")).toHaveLength(3)
    expect(screen.getByText(progress(0))).toBeVisible()

    await user.click(languagePicker())

    await expect(screen.findAllByRole("option")).resolves.toHaveLength(I18N.SUPPORTED_LOCALES.length)

    await user.keyboard("ukr")

    expect(screen.getAllByRole("option").map((option) => option.textContent)).toStrictEqual([
      `${copy.states.missing} ${locales[I18N.SUPPORTED_LOCALE.UK_UA]} uk-UA`,
    ])

    await user.keyboard("zzz")

    expect(screen.getByText(copy.noMatch)).toBeVisible()
  })

  it("switches every field to the chosen language and rates each language", async () => {
    const { onSave, user } = renderForm()

    await fill({ field: screen.getByLabelText("Title"), text: "Pricing", user })
    await fill({ field: screen.getByLabelText("Summary"), text: "How it works.", user })

    expect(screen.getByText(progress(1))).toBeVisible()

    await chooseLanguage({ locale: I18N.SUPPORTED_LOCALE.PL_PL, user })

    expect(screen.getByLabelText("Title")).toHaveAttribute("lang", I18N.SUPPORTED_LOCALE.PL_PL)
    expect(screen.getByLabelText("Summary")).toHaveValue("")

    await fill({ field: screen.getByLabelText("Title"), text: "Cennik", user })
    await user.click(languagePicker())
    const polish = await screen.findByRole("option", { name: /pl-PL/u })

    expect(polish).toHaveTextContent(copy.states.partial)

    await user.click(polish)
    await fill({ field: screen.getByLabelText("Summary"), text: "Jak to działa.", user })

    expect(screen.getByText(progress(2))).toBeVisible()

    await user.click(screen.getByRole("button", { name: "Save" }))

    expect(onSave).toHaveBeenCalledWith({
      summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "How it works.", [I18N.SUPPORTED_LOCALE.PL_PL]: "Jak to działa." },
      title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Pricing", [I18N.SUPPORTED_LOCALE.PL_PL]: "Cennik" },
    })
  })

  it("names the other languages with errors and moves to them", async () => {
    const { user } = renderForm()

    await fill({ field: screen.getByLabelText("Title"), text: "Pricing", user })
    await chooseLanguage({ locale: I18N.SUPPORTED_LOCALE.DE_DE, user })
    await fill({ field: screen.getByLabelText("Title"), text: TOO_LONG, user })
    await chooseLanguage({ locale: I18N.SUPPORTED_LOCALE.EN_US, user })

    const alert = screen.getByRole("alert")

    expect(alert).toHaveTextContent(formattedText({ message: copy.invalid, values: { languages: locales[I18N.SUPPORTED_LOCALE.DE_DE] } }))

    await user.click(
      within(alert).getByRole("button", {
        name: formattedText({ message: copy.showInvalid, values: { language: locales[I18N.SUPPORTED_LOCALE.DE_DE] } }),
      }),
    )

    expect(screen.getByLabelText("Title")).toHaveAttribute("lang", I18N.SUPPORTED_LOCALE.DE_DE)
    expect(screen.queryByRole("alert")).toBeNull()
    expect(languagePicker()).toHaveTextContent(copy.states.invalid)
  })

  it("shows a language's errors again when the form comes back to it", async () => {
    const { user } = renderForm()

    await chooseLanguage({ locale: I18N.SUPPORTED_LOCALE.DE_DE, user })
    await fill({ field: screen.getByLabelText("Title"), text: TOO_LONG, user })
    await user.tab()

    expect(screen.getByLabelText("Title")).toHaveAttribute("aria-invalid", "true")

    await chooseLanguage({ locale: I18N.SUPPORTED_LOCALE.EN_US, user })
    await chooseLanguage({ locale: I18N.SUPPORTED_LOCALE.DE_DE, user })

    expect(screen.getByLabelText("Title")).toHaveAttribute("aria-invalid", "true")
  })

  it("moves to the first language with an error when the form is submitted", async () => {
    const { onSave, user } = renderForm()

    await chooseLanguage({ locale: I18N.SUPPORTED_LOCALE.JA_JP, user })
    await fill({ field: screen.getByLabelText("Title"), text: "料金", user })
    await user.click(screen.getByRole("button", { name: "Save" }))

    const title = screen.getByLabelText("Title")

    expect(title).toHaveAttribute("lang", I18N.DEFAULT_LOCALE)
    expect(title).toHaveAttribute("aria-invalid", "true")
    expect(title).toHaveFocus()
    expect(onSave).not.toHaveBeenCalled()
  })
})

const openPanel = async (user: ReturnType<typeof userEvent.setup>): Promise<HTMLElement> => {
  await user.click(screen.getByRole("button", { name: copy.panel.open }))

  return screen.findByRole("dialog", { name: copy.panel.title })
}

const fillPolishInPanel = async ({
  sheet,
  user,
}: {
  readonly sheet: HTMLElement
  readonly user: ReturnType<typeof userEvent.setup>
}): Promise<void> => {
  const search = within(sheet).getByRole("searchbox", { name: copy.panel.search })
  await fill({ field: search, text: "pol", user })
  await user.click(within(sheet).getByLabelText(locales[I18N.SUPPORTED_LOCALE.PL_PL]))
  await user.paste("Cennik")
  await user.clear(search)
}

const fillTooLongPolish = async (user: ReturnType<typeof userEvent.setup>): Promise<HTMLElement> => {
  const sheet = await openPanel(user)
  await fill({ field: within(sheet).getByLabelText(locales[I18N.SUPPORTED_LOCALE.PL_PL]), text: TOO_LONG, user })
  await user.tab()

  expect(within(sheet).getByLabelText(locales[I18N.SUPPORTED_LOCALE.PL_PL])).toHaveAttribute("aria-invalid", "true")

  return sheet
}

describe(TranslationsSheet, () => {
  it("lists every language for one field, the source first, with what is missing", async () => {
    const { user } = renderForm()

    await fill({ field: screen.getByLabelText("Title"), text: "Pricing", user })
    const sheet = await openPanel(user)

    const rows = within(sheet).getAllByRole("listitem")

    expect(rows).toHaveLength(I18N.SUPPORTED_LOCALES.length)
    expect(rows[0]).toHaveAttribute("data-locale", I18N.DEFAULT_LOCALE)
    expect(within(present(rows[0])).getByText(copy.states.complete)).toBeInTheDocument()
    expect(within(sheet).getByRole("tab", { name: /Title/u })).toHaveTextContent(String(I18N.SUPPORTED_LOCALES.length - 1))
  })

  it("fills a language in the panel, narrows it to the missing ones and saves with the form", async () => {
    const { onSave, user } = renderForm()

    await fill({ field: screen.getByLabelText("Title"), text: "Pricing", user })
    const sheet = await openPanel(user)
    await fillPolishInPanel({ sheet, user })
    await user.click(within(sheet).getByRole("button", { name: copy.panel.missingOnly }))

    expect(within(sheet).queryByLabelText(locales[I18N.SUPPORTED_LOCALE.PL_PL])).toBeNull()
    expect(within(sheet).getAllByRole("listitem")).toHaveLength(I18N.SUPPORTED_LOCALES.length - 2)

    await user.click(within(sheet).getByRole("tab", { name: /Summary/u }))
    await fill({ field: within(sheet).getByRole("searchbox", { name: copy.panel.search }), text: "zzz", user })

    expect(within(sheet).getByText(copy.noMatch)).toBeVisible()

    await user.click(within(sheet).getByRole("button", { name: copy.panel.missingOnly }))
    await user.click(within(sheet).getByRole("button", { name: copy.panel.done }))
    await user.click(screen.getByRole("button", { name: "Save" }))

    expect(onSave).toHaveBeenCalledWith({
      summary: {},
      title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Pricing", [I18N.SUPPORTED_LOCALE.PL_PL]: "Cennik" },
    })
  })

  it("shows a language's errors again when the search brings its row back", async () => {
    const { user } = renderForm()
    const sheet = await fillTooLongPolish(user)

    const search = within(sheet).getByRole("searchbox", { name: copy.panel.search })
    await fill({ field: search, text: "ger", user })

    expect(within(sheet).queryByLabelText(locales[I18N.SUPPORTED_LOCALE.PL_PL])).toBeNull()

    await user.clear(search)

    expect(within(sheet).getByLabelText(locales[I18N.SUPPORTED_LOCALE.PL_PL])).toHaveAttribute("aria-invalid", "true")
  })

  it("shows a language's errors again when the missing filter is turned off", async () => {
    const { user } = renderForm()
    const sheet = await fillTooLongPolish(user)

    const missingOnly = within(sheet).getByRole("button", { name: copy.panel.missingOnly })
    await user.click(missingOnly)

    expect(within(sheet).queryByLabelText(locales[I18N.SUPPORTED_LOCALE.PL_PL])).toBeNull()

    await user.click(missingOnly)

    expect(within(sheet).getByLabelText(locales[I18N.SUPPORTED_LOCALE.PL_PL])).toHaveAttribute("aria-invalid", "true")
  })

  it("shows a field's errors again when its tab is chosen again", async () => {
    const { user } = renderForm()
    const sheet = await fillTooLongPolish(user)

    await user.click(within(sheet).getByRole("tab", { name: /Summary/u }))
    await user.click(within(sheet).getByRole("tab", { name: /Title/u }))

    expect(within(sheet).getByLabelText(locales[I18N.SUPPORTED_LOCALE.PL_PL])).toHaveAttribute("aria-invalid", "true")
  })

  it("shows the errors of a language the form has left when the panel opens", async () => {
    const { user } = renderForm()

    await chooseLanguage({ locale: I18N.SUPPORTED_LOCALE.PL_PL, user })
    await fill({ field: screen.getByLabelText("Title"), text: TOO_LONG, user })
    await chooseLanguage({ locale: I18N.SUPPORTED_LOCALE.EN_US, user })
    const sheet = await openPanel(user)

    expect(within(sheet).getByLabelText(locales[I18N.SUPPORTED_LOCALE.PL_PL])).toHaveAttribute("aria-invalid", "true")
  })
})
