import { render, screen } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LICENSE } from "~/src/modules/license/license.constants"

import { ActivationLimit } from "~/src/presentation/components/custom/pricing/activation-limit"

describe(ActivationLimit, () => {
  it.each([I18N.SUPPORTED_LOCALE.EN_US, I18N.SUPPORTED_LOCALE.JA_JP] as const)(
    "prints every tier's activation limit from LICENSE.ACTIVATION_LIMITS formatted for %s",
    (locale) => {
      render(
        <IntlProvider locale={locale} messages={{}} timeZone={I18N.DEFAULT_TIMEZONE}>
          <ul>
            {LICENSE.TIERS.map((tier) => (
              <li key={tier}>
                <ActivationLimit tier={tier} />
              </li>
            ))}
          </ul>
        </IntlProvider>,
      )

      expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toStrictEqual(
        LICENSE.TIERS.map((tier) => new Intl.NumberFormat(locale).format(LICENSE.ACTIVATION_LIMITS[tier])),
      )
    },
  )
})
