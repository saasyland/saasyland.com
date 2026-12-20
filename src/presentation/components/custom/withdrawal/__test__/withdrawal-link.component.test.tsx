import { screen } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { expect, it } from "vite-plus/test"

import { renderWithRouter } from "~/src/platform/testing/lib/render"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { WithdrawalLink } from "~/src/presentation/components/custom/withdrawal/withdrawal-link"

import { ROUTES } from "~/src/routes"

it.each<[SupportedLocale, string]>([
  ["en-US", "Withdraw from contract here"],
  ["pl-PL", "Odstąp od umowy tutaj"],
])("ends a %s page with a link to the withdrawal function", (locale, name) => {
  renderWithRouter({
    ui: (
      <IntlProvider locale={locale} messages={getTestMessages(locale)} timeZone="UTC">
        <WithdrawalLink className="pt-10" />
      </IntlProvider>
    ),
  })

  expect(screen.getByRole("contentinfo")).toHaveClass("pt-10")
  expect(screen.getByRole("link", { name })).toHaveAttribute("href", ROUTES.WITHDRAWAL)
})
