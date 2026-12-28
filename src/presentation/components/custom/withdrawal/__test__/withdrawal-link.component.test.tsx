import { screen } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { renderWithRouter } from "~/src/lib/testing/render/render"

import { WithdrawalLink } from "~/src/presentation/components/custom/withdrawal/withdrawal-link"

import { ROUTES } from "~/src/routes"

describe(WithdrawalLink, () => {
  it.each<[I18n["locale"], string]>([
    [I18N.SUPPORTED_LOCALE.EN_US, "Withdraw from contract here"],
    [I18N.SUPPORTED_LOCALE.PL_PL, "Odstąp od umowy tutaj"],
  ])("ends a %s page with a link to the withdrawal function", (locale, name) => {
    renderWithRouter({
      ui: (
        <IntlProvider locale={locale} messages={getTestMessages(locale)} timeZone={I18N.DEFAULT_TIMEZONE}>
          <WithdrawalLink className="pt-10" />
        </IntlProvider>
      ),
    })

    expect(screen.getByRole("contentinfo")).toHaveClass("pt-10")
    expect(screen.getByRole("link", { name })).toHaveAttribute("href", ROUTES.WITHDRAWAL)
  })
})
