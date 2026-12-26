import type { JSX, PropsWithChildren } from "react"

import { IntlProvider } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { usePageMessages } from "~/src/hooks/use-page-messages"
import { usePageTimeZone } from "~/src/hooks/use-page-time-zone"

export const TranslationsProvider = ({ children }: PropsWithChildren): JSX.Element => {
  const messages = usePageMessages()
  const timeZone = usePageTimeZone()

  return (
    <IntlProvider formats={I18N.FORMATS} locale={getCurrentLocale()} messages={messages} timeZone={timeZone}>
      {children}
    </IntlProvider>
  )
}
