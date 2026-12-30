import { screen } from "@testing-library/react"
import type { UserEvent } from "@testing-library/user-event"

import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import adminLabels from "~/messages/en-US/pages.admin.json"

export const languagePicker = (): HTMLElement =>
  screen.getByRole("button", { name: new RegExp(adminLabels.components.formLanguages.label, "u") })

export const chooseLanguage = async ({ locale, user }: { readonly locale: I18n["locale"]; readonly user: UserEvent }): Promise<void> => {
  await user.click(languagePicker())
  await user.click(await screen.findByRole("option", { name: new RegExp(locale, "u") }))
}
