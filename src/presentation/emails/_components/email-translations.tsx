import type { ComponentProps, JSX, PropsWithChildren } from "react"

import { IntlProvider } from "use-intl"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

export const EmailTranslations = ({
  children,
  ...props
}: PropsWithChildren<Pick<ComponentProps<typeof IntlProvider>, "locale" | "messages">>): JSX.Element => (
  <IntlProvider formats={I18N.FORMATS} timeZone={I18N.DEFAULT_TIMEZONE} {...props}>
    {children}
  </IntlProvider>
)
