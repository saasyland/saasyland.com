import type { JSX, PropsWithChildren } from "react"

import { IntlProvider } from "use-intl/react"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

interface TestMessagesProps extends PropsWithChildren {
  readonly locale?: I18n["locale"]
}

export const TestMessages = ({ children, locale = I18N.DEFAULT_LOCALE }: TestMessagesProps): JSX.Element => (
  <IntlProvider formats={I18N.FORMATS} locale={locale} messages={getTestMessages(locale)} timeZone={I18N.DEFAULT_TIMEZONE}>
    {children}
  </IntlProvider>
)
