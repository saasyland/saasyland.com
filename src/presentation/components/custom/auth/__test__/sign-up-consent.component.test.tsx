import { screen } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { describe, expect, it } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { SignUpConsent } from "~/src/presentation/components/custom/auth/sign-up-consent"

import { ROUTES } from "~/src/routes"

describe(SignUpConsent, () => {
  it.each([
    ["Terms of Service", ROUTES.TERMS],
    ["Privacy Policy", ROUTES.PRIVACY],
  ] as const)("links %s to %s", (name, href) => {
    renderWithRouter({
      router: createTestRouter(),
      ui: (
        <IntlProvider locale={I18N.SUPPORTED_LOCALE.EN_US} messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}>
          <SignUpConsent />
        </IntlProvider>
      ),
    })

    expect(screen.getByRole("link", { name })).toHaveAttribute("href", href)
  })
})
